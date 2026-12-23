const Plan = require('../models/Plan');
const User = require('../models/User');
const Coupon = require('../models/Coupon');
const axios = require('axios');
const crypto = require('crypto');

// Get plans with optional queries (userType, country)
exports.getPlans = async (req, res) => {
    try {
        const { userType, country, activeOnly } = req.query;
        let query = {};
        if (userType) query.userType = userType;
        if (country) {
            let countryRegexes = [
                { country: { $regex: new RegExp(`\\b${country}\\b`, 'i') } }
            ];

            const cLower = country.toLowerCase();
            
            // Only show 'Worldwide' and 'Others' plans if the user is NOT from India
            if (cLower !== 'india' && cLower !== 'in') {
                countryRegexes.push({ country: { $regex: /Others/i } });
                countryRegexes.push({ country: { $regex: /Worldwide/i } });
            }

            if (cLower === 'united states' || cLower === 'usa' || cLower === 'us') {
                countryRegexes.push({ country: { $regex: /\bunited states\b/i } });
                countryRegexes.push({ country: { $regex: /\busa\b/i } });
                countryRegexes.push({ country: { $regex: /\bus\b/i } });
            } else if (cLower === 'uae' || cLower === 'united arab emirates') {
                countryRegexes.push({ country: { $regex: /\buae\b/i } });
                countryRegexes.push({ country: { $regex: /\bunited arab emirates\b/i } });
            } else if (cLower === 'uk' || cLower === 'united kingdom') {
                countryRegexes.push({ country: { $regex: /\buk\b/i } });
                countryRegexes.push({ country: { $regex: /\bunited kingdom\b/i } });
            }
            
            query.$or = countryRegexes;
        }
        if (activeOnly === 'true') {
            query.status = 'Active';
        }

        const plans = await Plan.find(query).sort({ price: 1 });
        res.json(plans);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Create a plan
exports.createPlan = async (req, res) => {
    try {
        const { name, price, currency, status, inquiryLimit, duration, userType, country, description, planType, serviceType } = req.body;
        if (!name || !price || !inquiryLimit || !duration || !userType || !country) {
            return res.status(400).json({ message: 'Missing required fields' });
        }

        const plan = await Plan.create({
            name,
            price: Number(price),
            currency: currency || 'INR',
            status: status || 'Active',
            planType: planType || 'Regular',
            inquiryLimit: Number(inquiryLimit),
            duration,
            userType,
            country,
            serviceType: serviceType || 'All',
            description: description || ''
        });

        res.status(201).json(plan);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Update plan status
exports.updatePlan = async (req, res) => {
    try {
        const { id } = req.params;
        const updated = await Plan.findByIdAndUpdate(id, req.body, { new: true });
        if (!updated) {
            return res.status(404).json({ message: 'Plan not found' });
        }
        res.json(updated);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Delete a plan
exports.deletePlan = async (req, res) => {
    try {
        const { id } = req.params;
        const deleted = await Plan.findByIdAndDelete(id);
        if (!deleted) {
            return res.status(404).json({ message: 'Plan not found' });
        }
        res.json({ message: 'Plan deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Upgrade user plan
exports.upgradeUserPlan = async (req, res) => {
    try {
        const { planId } = req.body;
        if (!planId) {
            return res.status(400).json({ message: 'Plan ID is required' });
        }

        const plan = await Plan.findById(planId);
        if (!plan) {
            return res.status(404).json({ message: 'Plan not found' });
        }

        if (plan.status !== 'Active') {
            return res.status(400).json({ message: 'Selected plan is inactive' });
        }

        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        if (plan.planType === 'Topup') {
            // Check if user has an active regular plan that was paid for (price > 0)
            if (!user.activePlan || !user.planEndDate || user.planEndDate < new Date()) {
                return res.status(400).json({ message: 'You must have an active regular plan to purchase a top-up.' });
            }
            
            // Populate activePlan if it's just an ID
            const activePlanDoc = await Plan.findById(user.activePlan);
            if (!activePlanDoc || activePlanDoc.price <= 0 || (activePlanDoc.name && activePlanDoc.name.toLowerCase() === 'vendor lite')) {
                return res.status(400).json({ message: 'You can only purchase a top-up if you are on a paid premium plan.' });
            }
        }

        // Determine plan end date based on duration
        const planStartDate = new Date();
        const planEndDate = new Date();
        if (plan.duration === 'Monthly') {
            planEndDate.setMonth(planEndDate.getMonth() + 1);
        } else if (plan.duration === 'Quarterly') {
            planEndDate.setMonth(planEndDate.getMonth() + 3);
        } else if (plan.duration === 'Half-Yearly') {
            planEndDate.setMonth(planEndDate.getMonth() + 6);
        } else if (plan.duration === 'Yearly') {
            planEndDate.setFullYear(planEndDate.getFullYear() + 1);
        } else {
            planEndDate.setMonth(planEndDate.getMonth() + 1); // default to 1 month
        }

        let updateData = {};
        if (plan.planType === 'Topup') {
            updateData = {
                $inc: { topupEnquiryLimit: plan.inquiryLimit },
                topupPlanEndDate: planEndDate
            };
        } else {
            updateData = {
                activePlan: plan._id,
                planStartDate,
                planEndDate
            };
        }

        const updatedUser = await User.findByIdAndUpdate(
            req.user.id,
            updateData,
            { new: true }
        ).populate('activePlan');

        res.json({
            message: `Successfully upgraded to plan ${plan.name}`,
            user: updatedUser
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Create Razorpay Order for Plan subscription
exports.createRazorpayOrder = async (req, res) => {
    try {
        const { planId, couponCode } = req.body;
        if (!planId) {
            return res.status(400).json({ message: 'Plan ID is required' });
        }

        const plan = await Plan.findById(planId);
        if (!plan) {
            return res.status(404).json({ message: 'Plan not found' });
        }

        if (plan.status !== 'Active') {
            return res.status(400).json({ message: 'Selected plan is inactive' });
        }

        let isOutsideIndia = false;
        if (req.user) {
            const user = await User.findById(req.user.id);
            
            if (plan.planType === 'Topup') {
                if (!user.activePlan || !user.planEndDate || user.planEndDate < new Date()) {
                    return res.status(400).json({ message: 'You must have an active regular plan to purchase a top-up.' });
                }
                const activePlanDoc = await Plan.findById(user.activePlan);
                if (!activePlanDoc || activePlanDoc.price <= 0 || (activePlanDoc.name && activePlanDoc.name.toLowerCase() === 'vendor lite')) {
                    return res.status(400).json({ message: 'You can only purchase a top-up if you are on a paid premium plan.' });
                }
            }

            if (user && user.country && user.country.toLowerCase() !== 'india' && user.country.toLowerCase() !== 'in') {
                isOutsideIndia = true;
            }
        }

        let basePrice = plan.price;
        let currencyCode = isOutsideIndia ? 'USD' : 'INR';

        let finalPrice = basePrice;
        let discountAmount = 0;

        if (couponCode) {
            const coupon = await Coupon.findOne({ code: couponCode.toUpperCase() });
            if (coupon && coupon.status === 'Active' && new Date(coupon.expiryDate) >= new Date()) {
                let isPlanValid = true;
                if (coupon.applicablePlans && coupon.applicablePlans.length > 0) {
                    isPlanValid = coupon.applicablePlans.some(p => p.toString() === planId.toString());
                }
                if (isPlanValid) {
                    if (coupon.discountType === 'Percent') {
                        discountAmount = (basePrice * coupon.discountValue) / 100;
                    } else {
                        discountAmount = coupon.discountValue;
                    }
                    if (discountAmount > basePrice) {
                        discountAmount = basePrice;
                    }
                    finalPrice = basePrice - discountAmount;
                }
            }
        }

        const keyId = process.env.RAZORPAY_KEY_ID || 'rzp_test_SQFIjwkG0C66Mu';
        const keySecret = process.env.RAZORPAY_KEY_SECRET || '1Z1SD6PB3KZG5IVSyZ7FitVD';

        let isIndiaPlan = plan.country && (plan.country.toLowerCase() === 'india' || plan.country.toLowerCase() === 'in');
        let gstAmount = isIndiaPlan ? Math.round((finalPrice * 18) / 100) : 0;
        let totalPriceWithGst = finalPrice + gstAmount;

        const amountInPaise = Math.round(totalPriceWithGst * 100);

        const authHeader = 'Basic ' + Buffer.from(keyId + ':' + keySecret).toString('base64');
        const response = await axios.post(
            'https://api.razorpay.com/v1/orders',
            {
                amount: amountInPaise,
                currency: currencyCode,
                receipt: `rcpt_${plan._id.toString().slice(-6)}_${Date.now().toString().slice(-8)}`
            },
            {
                headers: {
                    'Authorization': authHeader,
                    'Content-Type': 'application/json'
                }
            }
        );

        const { convertCurrency } = require('../utils/currencyService');
        let inrConversion = null;
        if (currencyCode === 'USD') {
            inrConversion = await convertCurrency(totalPriceWithGst, 'USD', 'INR');
        }

        res.json({
            orderId: response.data.id,
            amount: response.data.amount,
            currency: response.data.currency,
            keyId: keyId,
            planName: plan.name,
            planPrice: basePrice,
            finalPrice: finalPrice,
            gstAmount: gstAmount,
            totalPriceWithGst: totalPriceWithGst,
            discountAmount: discountAmount,
            inrAmount: inrConversion ? inrConversion.new_amount : totalPriceWithGst,
            exchangeRate: inrConversion ? inrConversion.rate : 1,
            isConverted: !!inrConversion
        });
    } catch (error) {
        console.error('Razorpay Order Creation Error:', error.response?.data || error.message);
        res.status(500).json({ 
            message: 'Failed to create payment order', 
            error: error.response?.data?.error?.description || error.message 
        });
    }
};

// Verify Razorpay Payment Signature and Upgrade Plan
exports.verifyRazorpayPayment = async (req, res) => {
    try {
        const { planId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
        if (!planId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return res.status(400).json({ message: 'All payment verification details are required' });
        }

        const plan = await Plan.findById(planId);
        if (!plan) {
            return res.status(404).json({ message: 'Plan not found' });
        }

        const keySecret = process.env.RAZORPAY_KEY_SECRET || '1Z1SD6PB3KZG5IVSyZ7FitVD';

        const generated_signature = crypto
            .createHmac('sha256', keySecret)
            .update(razorpay_order_id + '|' + razorpay_payment_id)
            .digest('hex');

        if (generated_signature !== razorpay_signature) {
            return res.status(400).json({ message: 'Payment verification failed: Signature mismatch' });
        }

        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        if (plan.planType === 'Topup') {
            if (!user.activePlan || !user.planEndDate || user.planEndDate < new Date()) {
                return res.status(400).json({ message: 'You must have an active regular plan to purchase a top-up.' });
            }
            
            const activePlanDoc = await Plan.findById(user.activePlan);
            if (!activePlanDoc || activePlanDoc.price <= 0 || (activePlanDoc.name && activePlanDoc.name.toLowerCase() === 'vendor lite')) {
                return res.status(400).json({ message: 'You can only purchase a top-up if you are on a paid premium plan.' });
            }
        }

        const planStartDate = new Date();
        const planEndDate = new Date();
        if (plan.duration === 'Monthly') {
            planEndDate.setMonth(planEndDate.getMonth() + 1);
        } else if (plan.duration === 'Quarterly') {
            planEndDate.setMonth(planEndDate.getMonth() + 3);
        } else if (plan.duration === 'Half-Yearly') {
            planEndDate.setMonth(planEndDate.getMonth() + 6);
        } else if (plan.duration === 'Yearly') {
            planEndDate.setFullYear(planEndDate.getFullYear() + 1);
        } else {
            planEndDate.setMonth(planEndDate.getMonth() + 1);
        }

        let updateData = {};
        if (plan.planType === 'Topup') {
            updateData = {
                $inc: { topupEnquiryLimit: plan.inquiryLimit },
                topupPlanEndDate: planEndDate
            };
        } else {
            updateData = {
                activePlan: plan._id,
                planStartDate,
                planEndDate
            };
        }

        const updatedUser = await User.findByIdAndUpdate(
            req.user.id,
            updateData,
            { new: true }
        ).populate('activePlan');

        try {
            const PlanInvoice = require('../models/PlanInvoice');
            
            const userCountry = (user.country || '').trim().toLowerCase();
            const isOutsideIndia = userCountry && userCountry !== 'india' && userCountry !== 'in';

            let baseAmount = plan.price;
            let currency = isOutsideIndia ? 'USD' : (plan.currency || 'INR');
            let gstRate = isOutsideIndia ? 0 : 18;
            let gstAmount = isOutsideIndia ? 0 : Math.round(baseAmount * gstRate / 100);
            let totalAmount = baseAmount + gstAmount;
            
            let igstAmount = 0, cgstAmount = 0, sgstAmount = 0;
            if (!isOutsideIndia) {
                if (user.state && user.state.toLowerCase().includes('delhi')) {
                    cgstAmount = gstAmount / 2;
                    sgstAmount = gstAmount / 2;
                } else {
                    igstAmount = gstAmount;
                }
            }

            // Generate sequential Invoice No: LS + MM + YY + Sequence (starting at 28)
            const now = new Date();
            const monthStr = String(now.getMonth() + 1).padStart(2, '0'); // MM (e.g. 09)
            const yearStr = String(now.getFullYear()).slice(-2);          // YY (e.g. 26)
            const prefix = `LS${monthStr}${yearStr}`;

            const existingInvoices = await PlanInvoice.find({}, { invoiceNo: 1 }).lean();
            let maxSeq = 27; // Baseline: previous last invoice was 27, next begins from 28

            for (const inv of existingInvoices) {
                if (!inv || !inv.invoiceNo) continue;
                const match = inv.invoiceNo.match(/^LS\d{4}(\d+)$/);
                if (match) {
                    const seqNum = parseInt(match[1], 10);
                    if (!isNaN(seqNum) && seqNum > maxSeq) {
                        maxSeq = seqNum;
                    }
                }
            }

            const nextSeq = maxSeq + 1;
            const invoiceNo = `${prefix}${String(nextSeq).padStart(2, '0')}`;

            await PlanInvoice.create({
                vendor: user._id,
                invoiceNo,
                companyName: user.company || user.name || 'Vendor',
                address: [user.city, user.state, user.pincode, user.country].filter(Boolean).join(', '),
                country: user.country || 'India',
                currency: currency,
                gstNo: user.gst || '',
                panNo: user.pan || '',
                planName: plan.name,
                sacCode: isOutsideIndia ? '998313' : '9956',
                gstRate: gstRate,
                baseAmount,
                igstAmount,
                cgstAmount,
                sgstAmount,
                totalAmount,
                paymentMethod: 'Payment Gateway',
                paymentReferenceNo: razorpay_payment_id
            });
        } catch (invoiceErr) {
            console.error('Error generating invoice:', invoiceErr);
        }

        res.json({
            message: `Successfully subscribed to ${plan.name}`,
            user: updatedUser
        });
    } catch (error) {
        console.error('Razorpay Payment Verification Error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Pay for Plan Subscription via Wallet Balance
exports.payPlanViaWallet = async (req, res) => {
    try {
        const { planId, couponCode } = req.body;
        if (!planId) {
            return res.status(400).json({ message: 'Plan ID is required' });
        }

        const plan = await Plan.findById(planId);
        if (!plan) {
            return res.status(404).json({ message: 'Plan not found' });
        }

        if (plan.status !== 'Active') {
            return res.status(400).json({ message: 'Selected plan is inactive' });
        }

        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        if (plan.planType === 'Topup') {
            if (!user.activePlan || !user.planEndDate || user.planEndDate < new Date()) {
                return res.status(400).json({ message: 'You must have an active regular plan to purchase a top-up.' });
            }
            const activePlanDoc = await Plan.findById(user.activePlan);
            if (!activePlanDoc || activePlanDoc.price <= 0 || (activePlanDoc.name && activePlanDoc.name.toLowerCase() === 'vendor lite')) {
                return res.status(400).json({ message: 'You can only purchase a top-up if you are on a paid premium plan.' });
            }
        }

        let isOutsideIndia = false;
        if (user && user.country && user.country.toLowerCase() !== 'india' && user.country.toLowerCase() !== 'in') {
            isOutsideIndia = true;
        }

        let basePrice = plan.price;
        let finalPrice = basePrice;
        let discountAmount = 0;

        if (couponCode) {
            const coupon = await Coupon.findOne({ code: couponCode.toUpperCase() });
            if (coupon && coupon.status === 'Active' && new Date(coupon.expiryDate) >= new Date()) {
                let isPlanValid = true;
                if (coupon.applicablePlans && coupon.applicablePlans.length > 0) {
                    isPlanValid = coupon.applicablePlans.some(p => p.toString() === planId.toString());
                }
                if (isPlanValid) {
                    if (coupon.discountType === 'Percent') {
                        discountAmount = (basePrice * coupon.discountValue) / 100;
                    } else {
                        discountAmount = coupon.discountValue;
                    }
                    if (discountAmount > basePrice) {
                        discountAmount = basePrice;
                    }
                    finalPrice = basePrice - discountAmount;
                }
            }
        }

        let isIndiaPlan = plan.country && (plan.country.toLowerCase() === 'india' || plan.country.toLowerCase() === 'in');
        let currencyCode = isOutsideIndia ? 'USD' : (plan.currency || 'INR');
        let gstAmount = isIndiaPlan ? Math.round((finalPrice * 18) / 100) : 0;
        let totalPriceWithGst = finalPrice + gstAmount;

        const { convertCurrency } = require('../utils/currencyService');
        let inrConversion = null;
        let inrAmountToDeduct = totalPriceWithGst;

        if (currencyCode === 'USD') {
            inrConversion = await convertCurrency(totalPriceWithGst, 'USD', 'INR');
            inrAmountToDeduct = inrConversion.new_amount;
        }

        const currentWalletBalance = parseFloat(user.walletBalance) || 0;
        if (currentWalletBalance < inrAmountToDeduct) {
            const conversionNote = inrConversion ? ` (Converted from $${totalPriceWithGst} USD @ 1 USD = ₹${inrConversion.rate})` : '';
            return res.status(400).json({
                message: `Insufficient wallet balance. Required: ₹${inrAmountToDeduct.toLocaleString('en-IN')}${conversionNote}, Available: ₹${currentWalletBalance.toLocaleString('en-IN')}. Please recharge your wallet or pay online.`
            });
        }

        // Deduct from wallet balance
        user.walletBalance = currentWalletBalance - inrAmountToDeduct;

        const planStartDate = new Date();
        const planEndDate = new Date();
        if (plan.duration === 'Monthly') {
            planEndDate.setMonth(planEndDate.getMonth() + 1);
        } else if (plan.duration === 'Quarterly') {
            planEndDate.setMonth(planEndDate.getMonth() + 3);
        } else if (plan.duration === 'Half-Yearly') {
            planEndDate.setMonth(planEndDate.getMonth() + 6);
        } else if (plan.duration === 'Yearly') {
            planEndDate.setFullYear(planEndDate.getFullYear() + 1);
        } else {
            planEndDate.setMonth(planEndDate.getMonth() + 1);
        }

        if (plan.planType === 'Topup') {
            user.topupEnquiryLimit = (user.topupEnquiryLimit || 0) + plan.inquiryLimit;
            user.topupPlanEndDate = planEndDate;
        } else {
            user.activePlan = plan._id;
            user.planStartDate = planStartDate;
            user.planEndDate = planEndDate;
        }

        await user.save();

        const WalletTransaction = require('../models/WalletTransaction');
        const transactionDesc = inrConversion 
            ? `Plan Upgrade: ${plan.name} ($${totalPriceWithGst} USD @ ₹${inrConversion.rate}/USD) paid via Wallet`
            : `Plan Upgrade: ${plan.name} (${plan.duration || 'Plan'}) paid via Wallet`;

        await WalletTransaction.create({
            vendor: user._id,
            type: 'Debit',
            amount: inrAmountToDeduct,
            description: transactionDesc,
            balanceAfter: user.walletBalance
        });

        // Generate Tax Invoice
        try {
            const PlanInvoice = require('../models/PlanInvoice');
            const currency = isOutsideIndia ? 'USD' : (plan.currency || 'INR');
            const gstRate = isOutsideIndia ? 0 : 18;

            let igstAmount = 0, cgstAmount = 0, sgstAmount = 0;
            if (!isOutsideIndia) {
                if (user.state && user.state.toLowerCase().includes('delhi')) {
                    cgstAmount = gstAmount / 2;
                    sgstAmount = gstAmount / 2;
                } else {
                    igstAmount = gstAmount;
                }
            }

            const now = new Date();
            const monthStr = String(now.getMonth() + 1).padStart(2, '0');
            const yearStr = String(now.getFullYear()).slice(-2);
            const prefix = `LS${monthStr}${yearStr}`;

            const existingInvoices = await PlanInvoice.find({}, { invoiceNo: 1 }).lean();
            let maxSeq = 27;

            for (const inv of existingInvoices) {
                if (!inv || !inv.invoiceNo) continue;
                const match = inv.invoiceNo.match(/^LS\d{4}(\d+)$/);
                if (match) {
                    const seqNum = parseInt(match[1], 10);
                    if (!isNaN(seqNum) && seqNum > maxSeq) {
                        maxSeq = seqNum;
                    }
                }
            }

            const nextSeq = maxSeq + 1;
            const invoiceNo = `${prefix}${String(nextSeq).padStart(2, '0')}`;

            await PlanInvoice.create({
                vendor: user._id,
                invoiceNo,
                companyName: user.company || user.name || 'Vendor',
                address: [user.city, user.state, user.pincode, user.country].filter(Boolean).join(', '),
                country: user.country || 'India',
                currency: currency,
                gstNo: user.gst || '',
                panNo: user.pan || '',
                planName: plan.name,
                sacCode: isOutsideIndia ? '998313' : '9956',
                gstRate: gstRate,
                baseAmount: finalPrice,
                igstAmount,
                cgstAmount,
                sgstAmount,
                totalAmount: totalPriceWithGst,
                paymentMethod: 'Wallet Balance',
                paymentReferenceNo: `WAL-${Date.now().toString().slice(-8)}`
            });
        } catch (invoiceErr) {
            console.error('Error generating invoice for wallet payment:', invoiceErr);
        }

        const { sendNotification } = require('../utils/notificationService');
        if (typeof sendNotification === 'function') {
            sendNotification(
                user._id,
                `Plan upgraded to ${plan.name} successfully! ₹${totalPriceWithGst.toLocaleString('en-IN')} deducted from wallet.`,
                'success',
                '/vendor/upgrade'
            ).catch(() => {});
        }

        const updatedUser = await User.findById(user._id).populate('activePlan');

        res.json({
            message: `Successfully upgraded to ${plan.name} using Wallet Balance!`,
            user: updatedUser,
            deductedAmount: totalPriceWithGst,
            walletBalance: user.walletBalance
        });
    } catch (error) {
        console.error('Wallet Plan Payment Error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const UpgradeActivity = require('../models/UpgradeActivity');

exports.logUpgradeActivity = async (req, res) => {
    try {
        const { action, planId, planName, amount, notes } = req.body;
        
        await UpgradeActivity.create({
            vendor: req.user.id,
            action,
            planDetails: { planId, planName, amount },
            notes
        });

        res.status(201).json({ message: 'Activity logged successfully' });
    } catch (error) {
        console.error('Log Upgrade Activity Error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.getUpgradeRequests = async (req, res) => {
    try {
        const activities = await UpgradeActivity.find()
            .populate({
                path: 'vendor',
                select: 'name email phone company address role vendorTypes activePlan',
                populate: { path: 'activePlan', select: 'name' }
            })
            .sort({ createdAt: -1 })
            .lean();

        const vendorsMap = new Map();

        for (const act of activities) {
            if (!act.vendor) continue;
            
            const vendorId = act.vendor._id.toString();
            if (!vendorsMap.has(vendorId)) {
                vendorsMap.set(vendorId, {
                    vendor: {
                        _id: act.vendor._id,
                        name: act.vendor.name,
                        email: act.vendor.email,
                        phone: act.vendor.phone,
                        company: act.vendor.company,
                        address: act.vendor.address,
                        role: act.vendor.role || 'vendor'
                    },
                    currentPlan: act.vendor.activePlan?.name || 'Free / None',
                    latestActivity: act.createdAt,
                    activities: []
                });
            }
            
            vendorsMap.get(vendorId).activities.push(act);
        }

        const data = Array.from(vendorsMap.values());
        res.json({ data });
    } catch (error) {
        console.error('Get Upgrade Requests Error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Public lookup vendor by email for Meta Ads ₹549 quick checkout
exports.publicLookupVendor = async (req, res) => {
    try {
        const { email } = req.body;
        if (!email || !String(email).trim()) {
            return res.status(400).json({ message: 'Email is required' });
        }

        const vendor = await User.findOne({
            email: String(email).trim().toLowerCase(),
            role: 'vendor'
        })
            .select('_id name firstName lastName email phone company city state country verificationStatus')
            .populate('activePlan', 'name price');

        const plan = await Plan.findOne({ price: 449, status: 'Active', userType: 'vendor' })
            || await Plan.findOne({ price: 449, userType: 'vendor' });

        if (!plan) {
            return res.status(404).json({ message: '₹449 Plan is currently unavailable.' });
        }

        if (!vendor) {
            return res.json({ found: false, vendor: null, plan });
        }

        res.json({ found: true, vendor, plan });
    } catch (error) {
        console.error('Public Lookup Vendor Error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Public Razorpay order creation for ₹549 quick checkout
exports.publicCreateRazorpayOrder = async (req, res) => {
    try {
        const { vendorId, planId } = req.body;
        if (!planId) {
            return res.status(400).json({ message: 'planId is required' });
        }

        const vendor = vendorId ? await User.findById(vendorId) : null;
        const plan = await Plan.findById(planId);
        if (!plan) {
            return res.status(404).json({ message: 'Plan not found' });
        }

        const basePrice = Number(plan.price) || 449;
        const gstAmount = Math.round((basePrice * 18) / 100);
        const totalAmount = basePrice + gstAmount;
        const amountInPaise = Math.round(totalAmount * 100);

        const keyId = process.env.RAZORPAY_KEY_ID || 'rzp_test_SQFIjwkG0C66Mu';
        const keySecret = process.env.RAZORPAY_KEY_SECRET || '1Z1SD6PB3KZG5IVSyZ7FitVD';

        const axios = require('axios');
        const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

        const rzpRes = await axios.post(
            'https://api.razorpay.com/v1/orders',
            {
                amount: amountInPaise,
                currency: 'INR',
                receipt: `pub_${vendor ? vendor._id.toString().slice(-6) : 'new'}_${Date.now().toString().slice(-6)}`
            },
            {
                headers: {
                    Authorization: `Basic ${authHeader}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        const order = rzpRes.data;

        res.json({
            order,
            keyId,
            basePrice,
            gstAmount,
            totalAmount
        });
    } catch (error) {
        console.error('Public Razorpay Order Error:', error);
        res.status(500).json({ message: 'Failed to create payment order', error: error.message });
    }
};

// Public Razorpay payment verification & plan activation
exports.publicVerifyRazorpayPayment = async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature, vendorId, planId, name, email, phone, company } = req.body;
        const keySecret = process.env.RAZORPAY_KEY_SECRET || '1Z1SD6PB3KZG5IVSyZ7FitVD';

        const crypto = require('crypto');
        const generatedSignature = crypto
            .createHmac('sha256', keySecret)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');

        if (generatedSignature !== razorpay_signature) {
            return res.status(400).json({ message: 'Payment verification failed (Invalid signature)' });
        }

        const plan = await Plan.findById(planId);
        if (!plan) {
            return res.status(404).json({ message: 'Plan not found' });
        }

        const planStartDate = new Date();
        const planEndDate = new Date(planStartDate);
        planEndDate.setMonth(planEndDate.getMonth() + 1);

        let updatedVendor = null;
        let isNewVendor = false;

        if (vendorId) {
            updatedVendor = await User.findByIdAndUpdate(
                vendorId,
                {
                    activePlan: plan._id,
                    planStartDate,
                    planEndDate
                },
                { new: true }
            ).select('-password').populate('activePlan');
        } else {
            const cleanEmail = String(email || '').trim().toLowerCase();
            if (!cleanEmail) {
                return res.status(400).json({ message: 'Email is required to register vendor.' });
            }

            let existing = await User.findOne({ email: cleanEmail });
            if (existing) {
                updatedVendor = await User.findByIdAndUpdate(
                    existing._id,
                    {
                        activePlan: plan._id,
                        planStartDate,
                        planEndDate
                    },
                    { new: true }
                ).select('-password').populate('activePlan');
            } else {
                const bcrypt = require('bcryptjs');
                const salt = await bcrypt.genSalt(10);
                const hashedPassword = await bcrypt.hash(Math.random().toString(36).slice(-10) + Date.now(), salt);

                const created = await User.create({
                    name: (name || 'Vendor').trim(),
                    email: cleanEmail,
                    phone: (phone || '0000000000').trim(),
                    company: (company || name || '').trim(),
                    password: hashedPassword,
                    role: 'vendor',
                    isVerified: true,
                    verificationStatus: 'Approved',
                    approvedAt: planStartDate,
                    createdVia: 'self',
                    activePlan: plan._id,
                    planStartDate,
                    planEndDate
                });
                isNewVendor = true;
                updatedVendor = await User.findById(created._id).select('-password').populate('activePlan');
            }
        }

        res.json({
            success: true,
            isNewVendor,
            message: isNewVendor
                ? `Vendor registered and ${plan.name} activated successfully!`
                : `${plan.name} activated successfully!`,
            vendor: updatedVendor
        });
    } catch (error) {
        console.error('Public Verify Payment Error:', error);
        res.status(500).json({ message: 'Payment verification error', error: error.message });
    }
};

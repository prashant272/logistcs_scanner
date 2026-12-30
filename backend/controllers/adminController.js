const Admin = require('../models/Admin');
const User = require('../models/User');
const Enquiry = require('../models/Enquiry');
const jwt = require('jsonwebtoken');
const logActivity = require('../utils/activityLogger');
const ActivityLog = require('../models/ActivityLog');

// Generate JWT
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: '30d',
    });
};

// @desc    Auth admin & get token
// @route   POST /api/admin/login
// @access  Public
exports.loginAdmin = async (req, res) => {
    const { email, password } = req.body;

    // Hardcoded check for admin@2026
    if (email === 'admin@biryaniyoyo.com' && password === 'admin@2026') {
        // Create a dummy ID for the token since we are bypassing DB for now
        // OR find the actual admin in DB if exists. 
        // For simplicity requested by user:
        const token = jwt.sign({ id: 'ad0000000000000000000000' }, process.env.JWT_SECRET, { expiresIn: '30d' });

        return res.json({
            _id: 'ad0000000000000000000000',
            name: 'Master Admin',
            email: email,
            token: token,
        });
    }

    res.status(401).json({ message: 'Invalid email' });
};

// @desc    Get all vendors
// @route   GET /api/admin/vendors
// @access  Private
exports.getVendors = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;
        const search = req.query.search || '';
        const statusFilter = req.query.status || 'All Status';
        const serviceFilter = req.query.service || '';

        const query = { role: 'vendor' };

        if (serviceFilter) {
            const servicesArray = serviceFilter.split(',').map(s => s.trim());
            if (servicesArray.includes('Only Land')) {
                query.services = ['Land'];
            } else {
                query.services = { $in: servicesArray };
            }
        }
        if (req.user && req.user.role === 'RM') {
            query.assignedRM = req.user.id;
        }

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } },
                { phone: { $regex: search, $options: 'i' } },
                { company: { $regex: search, $options: 'i' } }
            ];
        }

        if (statusFilter !== 'All Status') {
            if (statusFilter === 'Approved') {
                query.$or = [{ verificationStatus: 'Approved' }, { isVerified: true, verificationStatus: { $nin: ['Approved', 'Declined', 'Pending', 'Pre Approved'] } }];
            } else if (statusFilter === 'Declined') {
                query.verificationStatus = 'Declined';
            } else if (statusFilter === 'Pending') {
                query.$or = [{ verificationStatus: 'Pending' }, { isVerified: false, verificationStatus: { $nin: ['Approved', 'Declined', 'Pending', 'Pre Approved'] } }];
            } else if (statusFilter === 'Pre Approved') {
                query.verificationStatus = 'Pre Approved';
            } else if (statusFilter === 'Pre-Approved Wallet') {
                query.preApprovedAmount = { $gt: 0 };
            } else if (statusFilter === 'Login') {
                // Use Indian Standard Time (Asia/Kolkata, UTC+5:30) so production UTC servers match Indian calendar day
                const now = new Date();
                const istDateStr = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // Formats as YYYY-MM-DD in IST
                const startOfDay = new Date(`${istDateStr}T00:00:00.000+05:30`);
                const endOfDay = new Date(`${istDateStr}T23:59:59.999+05:30`);
                query.lastActive = { $gte: startOfDay, $lte: endOfDay };
                // Must have logged in (lastActive should be strictly greater than createdAt by at least 1 second)
                query.$expr = { $gt: [{ $subtract: ["$lastActive", "$createdAt"] }, 5000] };
            } else if (statusFilter === 'Premium Vendors') {
                const Plan = require('../models/Plan');
                // Find plans containing the word 'Premium'
                const premiumPlans = await Plan.find({
                    price: { $gt: 0 },
                    name: { $regex: /premium/i }
                }).select('_id');
                const premiumPlanIds = premiumPlans.map(p => p._id);
                query.activePlan = { $in: premiumPlanIds };
                query.planEndDate = { $gt: new Date() };
            } else if (statusFilter === 'Paid Vendors') {
                const Plan = require('../models/Plan');
                // Find plans NOT containing the word 'Premium' but with price > 0
                const otherPaidPlans = await Plan.find({
                    price: { $gt: 0 },
                    name: { $not: /premium/i }
                }).select('_id');
                const otherPaidPlanIds = otherPaidPlans.map(p => p._id);
                query.activePlan = { $in: otherPaidPlanIds };
                query.planEndDate = { $gt: new Date() };
            }
        }

        const sortQuery = statusFilter === 'Login' ? { lastActive: -1 } : { createdAt: -1 };

        const totalCount = await User.countDocuments(query);
        const vendors = await User.find(query)
            .select('-password')
            .populate('assignedRM')
            .populate('activePlan')
            .sort(sortQuery)
            .skip(skip)
            .limit(limit);

        res.json({
            data: vendors,
            currentPage: page,
            totalPages: Math.ceil(totalCount / limit),
            totalCount
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Get all customers
// @route   GET /api/admin/customers
// @access  Private
exports.getCustomers = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;
        const search = req.query.search || '';

        const query = { role: 'customer' };
        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } },
                { phone: { $regex: search, $options: 'i' } },
                { company: { $regex: search, $options: 'i' } }
            ];
        }

        if (req.query.premium === 'true') {
            const freeDomains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'live.com', 'aol.com', 'icloud.com', 'mail.com', 'ymail.com', 'proton.me', 'protonmail.com', 'zoho.com'];
            const freeDomainRegexes = freeDomains.map(domain => new RegExp(`@${domain}$`, 'i'));
            
            query.$and = query.$and || [];
            query.$and.push({
                $or: [
                    { email: { $not: { $in: freeDomainRegexes } } },
                    { 
                        activePlan: { $ne: null },
                        planEndDate: { $gt: new Date() }
                    }
                ]
            });
        }

        const totalCount = await User.countDocuments(query);
        const customers = await User.find(query)
            .select('-password')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        res.json({
            data: customers,
            currentPage: page,
            totalPages: Math.ceil(totalCount / limit),
            totalCount
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Get all unique guests from enquiries
// @route   GET /api/admin/guests
// @access  Private
exports.getGuests = async (req, res) => {
    try {
        const Enquiry = require('../models/Enquiry');
        // Find enquiries where client is not set but guestEmail/guestName is provided
        const enquiries = await Enquiry.find({
            client: null,
            guestEmail: { $ne: '' }
        }).sort({ createdAt: -1 });

        const uniqueGuestsMap = {};
        enquiries.forEach(e => {
            if (e.guestEmail && !uniqueGuestsMap[e.guestEmail]) {
                uniqueGuestsMap[e.guestEmail] = {
                    name: e.guestName,
                    email: e.guestEmail,
                    phone: e.guestPhone,
                    company: e.guestCompany,
                    createdAt: e.createdAt
                };
            }
        });

        res.json(Object.values(uniqueGuestsMap));
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Get history of enquiries & bookings for a customer
// @route   GET /api/admin/customer-history/:id
// @access  Private
exports.getCustomerHistory = async (req, res) => {
    try {
        const Enquiry = require('../models/Enquiry');
        const PtlBooking = require('../models/PtlBooking');
        const User = require('../models/User');

        const customer = await User.findById(req.params.id);
        if (!customer) {
            return res.status(404).json({ message: 'Customer not found' });
        }

        const enquiries = await Enquiry.find({ client: req.params.id })
            .populate('responses.vendor', 'name company')
            .sort({ createdAt: -1 });

        let history = [];

        enquiries.forEach(enq => {
            history.push({
                _id: enq._id,
                isBooking: false,
                fromLocation: enq.fromLocation || '',
                toLocation: enq.toLocation || '',
                type: enq.type || 'LTL',
                price: null,
                vendor: null,
                responses: enq.responses || [],
                status: (enq.responses && enq.responses.length > 0) ? 'Responded' : 'Pending',
                createdAt: enq.createdAt
            });
        });

        const bookings = await PtlBooking.find({ user: req.params.id })
            .populate('vendor', 'name company')
            .sort({ createdAt: -1 });

        bookings.forEach(booking => {
            history.push({
                _id: booking._id,
                isBooking: true,
                fromLocation: booking.pickup_details?.city || 'N/A',
                toLocation: booking.drop_details?.city || 'N/A',
                type: 'Booking',
                price: booking.booking_details?.total_amount || 0,
                vendor: booking.vendor,
                status: booking.status || 'Accepted',
                createdAt: booking.createdAt
            });
        });

        history.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        res.json(history);
    } catch (error) {
        console.error("Error in getCustomerHistory:", error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Get history of enquiries accepted by a vendor
// @route   GET /api/admin/vendor-history/:id
// @access  Private
exports.getVendorHistory = async (req, res) => {
    try {
        const User = require('../models/User');
        const Enquiry = require('../models/Enquiry');

        const vendor = await User.findById(req.params.id).select('name company email lastActive createdAt');
        if (!vendor) {
            return res.status(404).json({ message: 'Vendor not found' });
        }

        const enquiries = await Enquiry.find({
            $or: [
                { 'responses': { $elemMatch: { vendor: req.params.id, status: { $in: ['Accepted', 'Quoted'] } } } },
                { vendor: req.params.id, status: { $in: ['Accepted', 'Quoted'] } }
            ]
        }).select('fromLocation toLocation type createdAt updatedAt responses isDirect isB2B client status').populate('client', 'role').sort({ createdAt: -1 });

        let history = [];
        enquiries.forEach(e => {
            const response = e.responses.find(r => r.vendor && r.vendor.toString() === req.params.id);
            const isDirectAccepted = e.vendor && e.vendor.toString() === req.params.id && ['Accepted', 'Quoted'].includes(e.status);
            if ((response && ['Accepted', 'Quoted'].includes(response.status)) || isDirectAccepted) {
                history.push({
                    enquiryId: e._id,
                    fromLocation: e.fromLocation,
                    toLocation: e.toLocation,
                    type: e.type,
                    isDirect: e.isDirect,
                    isB2B: Boolean(e.isB2B || (e.client && e.client.role === 'vendor')),
                    enquiryCreated: e.createdAt,
                    acceptedAt: response ? response.createdAt : (e.updatedAt || e.createdAt),
                    status: response ? response.status : e.status
                });
            }
        });

        // Sort history by accepted date descending (newest first)
        history.sort((a, b) => b.acceptedAt - a.acceptedAt);

        res.json({
            vendor: vendor,
            history: history
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Unaccept an enquiry for a vendor (Admin action)
// @route   PUT /api/admin/vendor-history/:vendorId/unaccept/:enquiryId
// @access  Private
exports.adminUnacceptEnquiry = async (req, res) => {
    try {
        const Enquiry = require('../models/Enquiry');
        const { vendorId, enquiryId } = req.params;

        const enquiry = await Enquiry.findById(enquiryId);
        if (!enquiry) {
            return res.status(404).json({ message: 'Enquiry not found' });
        }

        // Find the response
        const responseIndex = enquiry.responses.findIndex(r => r.vendor && r.vendor.toString() === vendorId);
        if (responseIndex === -1) {
            return res.status(404).json({ message: 'Vendor response not found in this enquiry' });
        }

        // Remove the response completely to revert the acceptance
        enquiry.responses.splice(responseIndex, 1);

        // If direct enquiry, revert the whole enquiry status
        if (enquiry.isDirect && enquiry.vendor && enquiry.vendor.toString() === vendorId) {
            enquiry.status = 'Pending';
        }

        await enquiry.save();
        res.json({ message: 'Enquiry acceptance reverted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Get history of enquiries & bookings for a guest by email or phone
// @route   GET /api/admin/guest-history
// @access  Private
exports.getGuestHistory = async (req, res) => {
    try {
        const { email, phone } = req.query;
        const Enquiry = require('../models/Enquiry');
        let query = { client: null };
        if (email) {
            query.guestEmail = email;
        } else if (phone) {
            query.guestPhone = phone;
        } else {
            return res.status(400).json({ message: 'Email or phone parameter is required' });
        }

        const history = await Enquiry.find(query)
            .populate('vendor', 'name company email')
            .sort({ createdAt: -1 });
        res.json(history);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Impersonate vendor / Get login token for vendor
// @route   GET /api/admin/impersonate/:vendorId
// @access  Private
exports.impersonateVendor = async (req, res) => {
    try {
        const userToImpersonate = await User.findById(req.params.vendorId);
        if (!userToImpersonate || (userToImpersonate.role !== 'vendor' && userToImpersonate.role !== 'customer')) {
            return res.status(404).json({ message: 'User not found or cannot be impersonated' });
        }

        // Generate userToken for this user with impersonated flag
        const token = jwt.sign({ id: userToImpersonate._id, impersonated: true }, process.env.JWT_SECRET, { expiresIn: '30d' });
        res.json({ token, user: userToImpersonate });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Toggle vendor verification status
// @route   PUT /api/admin/vendors/:id/verify
// @access  Private
exports.toggleVendorVerification = async (req, res) => {
    try {
        const { status } = req.body;
        if (status && !['Pending', 'Pre Approved', 'Approved', 'Declined'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status value' });
        }
        const vendor = await User.findById(req.params.id);
        if (!vendor || vendor.role !== 'vendor') {
            return res.status(404).json({ message: 'Vendor not found' });
        }
        if (status) {
            vendor.verificationStatus = status;
            vendor.isVerified = (status === 'Approved');
            if (status === 'Pre Approved') {
                vendor.preApprovedAt = new Date();
                vendor.uploadedDocument = ''; // Clear old document so popup shows
            }
        } else {
            // fallback toggle logic
            vendor.isVerified = !vendor.isVerified;
            vendor.verificationStatus = vendor.isVerified ? 'Approved' : 'Declined';
        }

        if (vendor.isVerified && !vendor.approvedAt) {
            vendor.approvedAt = new Date();
        }

        await vendor.save();

        // Send email notification to vendor about the status change
        const { sendVendorStatusUpdateEmail } = require('../services/notificationService');
        await sendVendorStatusUpdateEmail(vendor.email, vendor.name, vendor.isVerified);

        res.json(vendor);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Bulk Verify & Set Limit for Vendors via Excel
// @route   POST /api/admin/vendors/bulk-verify
// @access  Private
exports.bulkVerifyVendors = async (req, res) => {
    try {
        const { vendors, limitType } = req.body;
        if (!Array.isArray(vendors)) {
            return res.status(400).json({ message: 'Invalid data format' });
        }

        let updatedCount = 0;
        let notFoundCount = 0;

        for (const vData of vendors) {
            const { email, amount } = vData;
            if (!email) continue;
            
            // Search case-insensitively
            const vendor = await User.findOne({ email: new RegExp('^' + email.trim() + '$', 'i'), role: 'vendor' });
            if (!vendor) {
                notFoundCount++;
                continue;
            }

            vendor.isVerified = true;
            vendor.verificationStatus = 'Approved';
            if (!vendor.approvedAt) vendor.approvedAt = new Date();

            const finalAmount = Number(amount) || 500000;
            if (limitType === 'preApproved') {
                vendor.preApprovedAmount = finalAmount;
            } else {
                vendor.walletBalance = finalAmount;
            }

            await vendor.save();
            updatedCount++;
        }

        res.json({ message: `Successfully verified and updated ${updatedCount} vendors. (${notFoundCount} emails not found)` });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Set Pre-approved wallet limit for vendor
// @route   PUT /api/admin/vendors/:id/pre-approve-wallet
// @access  Private
exports.setPreApprovedWallet = async (req, res) => {
    try {
        const { amount } = req.body;
        const vendor = await User.findById(req.params.id);
        if (!vendor || vendor.role !== 'vendor') {
            return res.status(404).json({ message: 'Vendor not found' });
        }
        if (vendor.verificationStatus !== 'Approved') {
            return res.status(400).json({ message: 'Vendor must be approved to receive a pre-approved wallet limit' });
        }
        vendor.preApprovedAmount = Number(amount) || 0;
        await vendor.save();
        res.json({ message: 'Pre-approved limit set successfully', preApprovedAmount: vendor.preApprovedAmount });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Admin pricing management controllers
// @desc    Get pricing for a specific vendor
// @route   GET /api/admin/pricing/:vendorId
// @access  Private
exports.adminGetVendorPricing = async (req, res) => {
    try {
        const Pricing = require('../models/Pricing');
        const pricing = await Pricing.find({ vendor: req.params.vendorId }).sort({ createdAt: -1 });
        res.json(pricing);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Add pricing for a specific vendor
// @route   POST /api/admin/pricing
// @access  Private
exports.adminAddPricing = async (req, res) => {
    try {
        const Pricing = require('../models/Pricing');
        const {
            vendorId,
            fromLocation,
            toLocation,
            type,
            category,
            airline,
            shippingLine,
            weightRange,
            truckLoad,
            vehicleType,
            handlingType,
            additionalServices,
            deliverySpeed,
            validUntil,
            price
        } = req.body;

        if (!vendorId) {
            return res.status(400).json({ message: 'vendorId is required' });
        }

        const pricing = await Pricing.create({
            vendor: vendorId,
            fromLocation,
            toLocation,
            type,
            category,
            airline,
            shippingLine,
            weightRange,
            truckLoad,
            vehicleType,
            handlingType,
            additionalServices,
            deliverySpeed,
            validUntil,
            price: Number(price),
            status: 'active'
        });

        res.status(201).json(pricing);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Toggle pricing status
// @route   PUT /api/admin/pricing/:id/toggle
// @access  Private
exports.adminTogglePricingStatus = async (req, res) => {
    try {
        const Pricing = require('../models/Pricing');
        const pricing = await Pricing.findById(req.params.id);
        if (!pricing) {
            return res.status(404).json({ message: 'Pricing entry not found' });
        }
        pricing.status = pricing.status === 'active' ? 'disabled' : 'active';
        await pricing.save();
        res.json(pricing);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Delete pricing entry
// @route   DELETE /api/admin/pricing/:id
// @access  Private
exports.adminDeletePricing = async (req, res) => {
    try {
        const Pricing = require('../models/Pricing');
        const pricing = await Pricing.findByIdAndDelete(req.params.id);
        if (!pricing) {
            return res.status(404).json({ message: 'Pricing entry not found' });
        }
        res.json({ message: 'Pricing entry deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Update pricing entry
// @route   PUT /api/admin/pricing/:id
// @access  Private
exports.adminUpdatePricing = async (req, res) => {
    try {
        const Pricing = require('../models/Pricing');
        const {
            fromLocation,
            toLocation,
            type,
            category,
            airline,
            shippingLine,
            weightRange,
            truckLoad,
            vehicleType,
            handlingType,
            additionalServices,
            deliverySpeed,
            validUntil,
            price
        } = req.body;

        const pricing = await Pricing.findById(req.params.id);
        if (!pricing) {
            return res.status(404).json({ message: 'Pricing entry not found' });
        }

        pricing.fromLocation = fromLocation || pricing.fromLocation;
        pricing.toLocation = toLocation || pricing.toLocation;
        pricing.type = type || pricing.type;
        pricing.category = category !== undefined ? category : pricing.category;
        pricing.airline = airline !== undefined ? airline : pricing.airline;
        pricing.shippingLine = shippingLine !== undefined ? shippingLine : pricing.shippingLine;
        pricing.weightRange = weightRange !== undefined ? weightRange : pricing.weightRange;
        pricing.truckLoad = truckLoad !== undefined ? truckLoad : pricing.truckLoad;
        pricing.vehicleType = vehicleType !== undefined ? vehicleType : pricing.vehicleType;
        pricing.handlingType = handlingType !== undefined ? handlingType : pricing.handlingType;
        pricing.additionalServices = additionalServices !== undefined ? additionalServices : pricing.additionalServices;
        pricing.deliverySpeed = deliverySpeed || pricing.deliverySpeed;
        pricing.validUntil = validUntil || pricing.validUntil;
        pricing.price = price !== undefined ? Number(price) : pricing.price;

        await pricing.save();
        res.json(pricing);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};


// @desc    Get dashboard stats for admin
// @route   GET /api/admin/dashboard-stats
// @access  Private
exports.getAdminDashboardStats = async (req, res) => {
    try {
        const Enquiry = require('../models/Enquiry');
        const Complaint = require('../models/Complaint');
        const FinanceApplication = require('../models/FinanceApplication');
        const User = require('../models/User');

        let dateFilter = {};
        if (req.query.startDate && req.query.endDate) {
            const startDate = new Date(req.query.startDate);
            const endDate = new Date(req.query.endDate);
            endDate.setHours(23, 59, 59, 999);
            dateFilter = { createdAt: { $gte: startDate, $lte: endDate } };
        }

        // Parallel queries for speed
        const [
            totalCustomers,
            totalVendors,
            pendingVendors,
            totalEnquiries,
            acceptedEnquiries,
            rejectedEnquiries,
            totalFinanceApps,
            pendingFinanceApps,
            totalComplaints,
            openComplaints,
            recentVendors,
            recentBookings,
            guestEmails,
            recentAllEnquiries
        ] = await Promise.all([
            User.countDocuments({ role: 'customer', ...dateFilter }),
            User.countDocuments({ role: 'vendor', ...dateFilter }),
            User.countDocuments({ role: 'vendor', verificationStatus: { $ne: 'Approved' }, ...dateFilter }),
            Enquiry.countDocuments(dateFilter),
            Enquiry.countDocuments({ status: 'Accepted', ...dateFilter }),
            Enquiry.countDocuments({ status: 'Declined', ...dateFilter }),
            FinanceApplication.countDocuments(dateFilter),
            FinanceApplication.countDocuments({ adminStatus: 'Pending', ...dateFilter }),
            Complaint.countDocuments(dateFilter),
            Complaint.countDocuments({ status: 'Pending', ...dateFilter }),
            User.find({ role: 'vendor', ...dateFilter }).sort({ createdAt: -1 }).limit(5).select('name email company isVerified verificationStatus createdAt'),
            Enquiry.find({ status: 'Accepted', ...dateFilter }).sort({ createdAt: -1 }).limit(5).populate('client', 'name email').populate('vendor', 'name company'),
            Enquiry.distinct('guestEmail', { client: null, guestEmail: { $ne: '' }, ...dateFilter }),
            Enquiry.find(dateFilter).sort({ createdAt: -1 }).limit(8).populate('client', 'name email').populate('vendor', 'name company')
        ]);

        res.json({
            users: {
                customers: totalCustomers,
                vendors: totalVendors,
                pendingVendors: pendingVendors,
                guests: guestEmails.length
            },
            enquiries: {
                total: totalEnquiries,
                accepted: acceptedEnquiries,
                rejected: rejectedEnquiries
            },
            finance: {
                total: totalFinanceApps,
                pending: pendingFinanceApps
            },
            complaints: {
                total: totalComplaints,
                open: openComplaints
            },
            recentActivity: {
                vendors: recentVendors,
                bookings: recentBookings,
                enquiries: recentAllEnquiries
            }
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Get all enquiries for Admin with pagination and search
exports.getEnquiries = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const search = req.query.search || '';

        let query = {};
        if (search) {
            query = {
                $or: [
                    { guestName: { $regex: search, $options: 'i' } },
                    { guestEmail: { $regex: search, $options: 'i' } },
                    { fromLocation: { $regex: search, $options: 'i' } },
                    { toLocation: { $regex: search, $options: 'i' } }
                ]
            };
        }

        const skip = (page - 1) * limit;
        const Enquiry = require('../models/Enquiry');
        const enquiries = await Enquiry.find(query)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate('client', 'name email company phone role')
            .populate('vendor', 'name email company phone')
            .populate('responses.vendor', 'name email company phone');

        const total = await Enquiry.countDocuments(query);

        res.json({
            enquiries,
            total,
            page,
            pages: Math.ceil(total / limit)
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Update an enquiry (Admin)
exports.updateEnquiry = async (req, res) => {
    try {
        const Enquiry = require('../models/Enquiry');
        const User = require('../models/User');

        const enquiry = await Enquiry.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!enquiry) {
            return res.status(404).json({ message: 'Enquiry not found' });
        }

        // If client exists, synchronize client user record as well
        if (enquiry.client) {
            const clientUpdates = {};
            if (req.body.guestName) clientUpdates.name = req.body.guestName;
            if (req.body.guestEmail) clientUpdates.email = req.body.guestEmail;
            if (req.body.guestPhone) clientUpdates.phone = req.body.guestPhone;
            if (req.body.guestCompany) clientUpdates.company = req.body.guestCompany;
            if (Object.keys(clientUpdates).length > 0) {
                await User.findByIdAndUpdate(enquiry.client, clientUpdates);
            }
        }

        res.json({ message: 'Enquiry updated successfully', enquiry });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Delete an enquiry (Admin)
exports.deleteEnquiry = async (req, res) => {
    try {
        const Enquiry = require('../models/Enquiry');
        const enquiry = await Enquiry.findByIdAndDelete(req.params.id);
        if (!enquiry) {
            return res.status(404).json({ message: 'Enquiry not found' });
        }
        res.json({ message: 'Enquiry deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Add User (Admin) - bypasses OTP
exports.adminAddUser = async (req, res) => {
    try {
        const User = require('../models/User');
        const bcrypt = require('bcryptjs');
        const { sendAdminCreatedUserEmail } = require('../services/notificationService');
        const { name, email, phone, role, company, address, country, state, city } = req.body;
        let { password } = req.body;

        if (!name || !email || !phone || !role) {
            return res.status(400).json({ message: 'Please fill in all required fields' });
        }

        const userExists = await User.findOne({ email });
        if (userExists) {
            return res.status(400).json({ message: 'User with this email already exists' });
        }

        let generatedPassword = false;
        if (!password) {
            // Auto-generate an 8-character password
            password = Math.random().toString(36).slice(-8);
            generatedPassword = true;
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const user = await User.create({
            name,
            email,
            password: hashedPassword,
            phone,
            role,
            company: company || '',
            address: address || '',
            country: country || '',
            state: state || '',
            city: city || '',
            isVerified: role === 'vendor' ? false : true,
            verificationStatus: role === 'vendor' ? 'Pending' : undefined,
            createdVia: 'admin'
        });

        // Send email with credentials
        try {
            await sendAdminCreatedUserEmail(email, name, password, role);
        } catch (emailError) {
            console.error('Failed to send admin-created user email', emailError);
            // We don't fail the registration if email fails, but we might want to log it
        }

        // Log activity if it's a vendor
        if (role === 'vendor') {
            await ActivityLog.create({
                vendorId: user._id,
                action: 'Vendor Created',
                performedBy: req.user ? req.user.id : null,
                performedByRole: 'admin',
                details: 'Admin created vendor profile'
            });
        }

        res.status(201).json({ message: 'User added successfully', user });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Update vendor credit days
exports.updateVendorCreditDays = async (req, res) => {
    try {
        const vendorId = req.params.id;
        const { takesCreditDays, givesCreditDays } = req.body;

        const vendor = await User.findById(vendorId);
        if (!vendor || vendor.role !== 'vendor') {
            return res.status(404).json({ message: 'Vendor not found' });
        }

        vendor.takesCreditDays = Number(takesCreditDays) || 0;
        vendor.givesCreditDays = Number(givesCreditDays) || 0;

        await vendor.save();

        await logActivity('UPDATE_CREDIT_LIMIT', req, vendorId, { takesCreditDays, givesCreditDays });

        res.json({ message: 'Vendor credit days updated successfully', vendor });
    } catch (error) {
        console.error('Update credit error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Update vendor enquiry limit manually (by admin)
exports.updateVendorEnquiryLimit = async (req, res) => {
    try {
        const vendorId = req.params.id;
        const { limit } = req.body;

        if (limit === undefined || isNaN(limit)) {
            return res.status(400).json({ message: 'Valid limit is required' });
        }

        const vendor = await User.findById(vendorId);
        if (!vendor || vendor.role !== 'vendor') {
            return res.status(404).json({ message: 'Vendor not found' });
        }

        vendor.customEnquiryLimit = Number(limit);

        // If admin updates the limit manually, we should ensure it doesn't instantly expire.
        // Sync it with the main plan's end date, or if they don't have one, just clear the topup expiry
        // so it's a permanent override until changed.
        if (vendor.planEndDate) {
            vendor.topupPlanEndDate = vendor.planEndDate;
        } else {
            vendor.topupPlanEndDate = null;
        }

        await vendor.save();

        await logActivity('UPDATE_ENQUIRY_LIMIT', req, vendorId, { limit });

        res.json({ message: 'Vendor enquiry limit updated successfully', vendor });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Update vendor plan manually (by admin)
exports.updateVendorPlan = async (req, res) => {
    try {
        const vendorId = req.params.id;
        const { planId } = req.body;

        const vendor = await User.findById(vendorId);
        if (!vendor || vendor.role !== 'vendor') {
            return res.status(404).json({ message: 'Vendor not found' });
        }

        if (!planId) {
            // Revert to ₹0 Free Plan
            const { getDefaultFreePlan } = require('../utils/planUtils');
            const freePlan = await getDefaultFreePlan('vendor');
            vendor.activePlan = freePlan ? freePlan._id : null;
            vendor.planStartDate = freePlan ? new Date() : null;
            vendor.planEndDate = null;
        } else {
            const Plan = require('../models/Plan');
            const plan = await Plan.findById(planId);
            if (!plan) {
                return res.status(404).json({ message: 'Plan not found' });
            }

            const startDate = new Date();
            const endDate = new Date(startDate);
            if (plan.duration === 'Yearly') {
                endDate.setFullYear(endDate.getFullYear() + 1);
            } else if (plan.duration === 'Half-Yearly') {
                endDate.setMonth(endDate.getMonth() + 6);
            } else if (plan.duration === 'Quarterly') {
                endDate.setMonth(endDate.getMonth() + 3);
            } else {
                endDate.setMonth(endDate.getMonth() + 1);
            }

            vendor.activePlan = plan._id;
            vendor.planStartDate = startDate;
            vendor.planEndDate = endDate;
        }

        await vendor.save();

        const updatedVendor = await User.findById(vendorId).populate('activePlan').select('-password');
        res.json({ message: 'Vendor plan updated successfully', vendor: updatedVendor });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Update vendor details
// @route   PUT /api/admin/vendors/:id
// @access  Private (Admin)
exports.updateVendorDetails = async (req, res) => {
    try {
        const vendorId = req.params.id;
        const { company, email, phone, country, services, vendorTypes, createdAt, approvedAt } = req.body;

        const vendor = await User.findById(vendorId);
        if (!vendor || vendor.role !== 'vendor') {
            return res.status(404).json({ message: 'Vendor not found' });
        }

        let changes = [];
        if (company && vendor.company !== company) {
            changes.push(`Company: ${vendor.company || 'None'} -> ${company}`);
            vendor.company = company;
        }
        if (email && vendor.email !== email) {
            changes.push(`Email: ${vendor.email || 'None'} -> ${email}`);
            vendor.email = email;
        }
        if (phone && vendor.phone !== phone) {
            changes.push(`Phone: ${vendor.phone || 'None'} -> ${phone}`);
            vendor.phone = phone;
        }
        if (country && vendor.country !== country) {
            changes.push(`Country: ${vendor.country || 'None'} -> ${country}`);
            vendor.country = country;
        }
        if (services && JSON.stringify(vendor.services) !== JSON.stringify(services)) {
            const oldServices = vendor.services || [];
            const newServices = services || [];
            const added = newServices.filter(s => !oldServices.includes(s));
            const removed = oldServices.filter(s => !newServices.includes(s));
            let sMsg = [];
            if (added.length) sMsg.push(`Added [${added.join(', ')}]`);
            if (removed.length) {
                sMsg.push(`Removed [${removed.join(', ')}]`);
                vendor.unselectedServicesHistory = vendor.unselectedServicesHistory || [];
                removed.forEach(s => {
                    vendor.unselectedServicesHistory.push({ service: s, unselectedAt: new Date() });
                });
            }
            changes.push(`Services (${sMsg.join(' | ')})`);
            vendor.services = services;
        }
        if (vendorTypes && JSON.stringify(vendor.vendorTypes) !== JSON.stringify(vendorTypes)) {
            const oldTypes = vendor.vendorTypes || [];
            const newTypes = vendorTypes || [];
            const added = newTypes.filter(t => !oldTypes.includes(t));
            const removed = oldTypes.filter(t => !newTypes.includes(t));
            let tMsg = [];
            if (added.length) tMsg.push(`Added [${added.join(', ')}]`);
            if (removed.length) tMsg.push(`Removed [${removed.join(', ')}]`);
            changes.push(`Vendor Types (${tMsg.join(' | ')})`);
            vendor.vendorTypes = vendorTypes;
        }

        if (createdAt) {
            const newCreatedAt = new Date(createdAt);
            if (!isNaN(newCreatedAt.getTime())) {
                const oldCreatedAtTime = vendor.createdAt ? new Date(vendor.createdAt).getTime() : 0;
                if (oldCreatedAtTime !== newCreatedAt.getTime()) {
                    const oldStr = vendor.createdAt ? new Date(vendor.createdAt).toISOString() : 'None';
                    changes.push(`Created Date: ${oldStr} -> ${newCreatedAt.toISOString()}`);
                    vendor.createdAt = newCreatedAt;
                    vendor.markModified('createdAt');
                }
            }
        }

        if (approvedAt !== undefined) {
            if (!approvedAt) {
                if (vendor.approvedAt) {
                    changes.push(`Approved Date: ${new Date(vendor.approvedAt).toISOString()} -> None`);
                    vendor.approvedAt = null;
                    vendor.markModified('approvedAt');
                }
            } else {
                const newApprovedAt = new Date(approvedAt);
                if (!isNaN(newApprovedAt.getTime())) {
                    const oldApprovedAtTime = vendor.approvedAt ? new Date(vendor.approvedAt).getTime() : 0;
                    if (oldApprovedAtTime !== newApprovedAt.getTime()) {
                        const oldApprovedStr = vendor.approvedAt ? new Date(vendor.approvedAt).toISOString() : 'None';
                        changes.push(`Approved Date: ${oldApprovedStr} -> ${newApprovedAt.toISOString()}`);
                        vendor.approvedAt = newApprovedAt;
                        vendor.markModified('approvedAt');
                    }
                }
            }
        }

        await vendor.save();

        if (changes.length > 0) {
            await ActivityLog.create({
                vendorId: vendor._id,
                action: 'ADMIN_UPDATED_DETAILS',
                performedBy: req.user ? req.user.id : null,
                performedByRole: 'admin',
                details: `Admin updated vendor details. Changes: ${changes.join(', ')}`
            });
        }

        const updatedVendor = await User.findById(vendorId).populate('activePlan').select('-password');
        res.json({ message: 'Vendor details updated successfully', vendor: updatedVendor });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.verifyVendorDocuments = async (req, res) => {
    try {
        const vendorId = req.params.id;
        const { gst, pan, isBranchOf, branchAddress } = req.body;

        const vendor = await User.findById(vendorId);
        if (!vendor || vendor.role !== 'vendor') {
            return res.status(404).json({ message: 'Vendor not found' });
        }

        if (!gst && !pan) {
            return res.status(400).json({ message: 'Please provide at least GST or PAN to verify documents.' });
        }

        // Strict Check: GST must ALWAYS be unique, even for a branch.
        if (gst) {
            const duplicateGst = await User.findOne({ _id: { $ne: vendorId }, role: 'vendor', gst });
            if (duplicateGst) {
                // If it's a branch creation attempt but they reused the exact same GST, reject it
                if (isBranchOf) {
                    return res.status(400).json({ message: `This exact GST is already in use by ${duplicateGst.company}. A branch must have a unique GST.` });
                } else {
                    return res.status(409).json({
                        message: `Duplicate GST detected`,
                        duplicateVendor: {
                            _id: duplicateGst._id,
                            company: duplicateGst.company,
                            email: duplicateGst.email,
                            phone: duplicateGst.phone,
                            gst: duplicateGst.gst,
                            pan: duplicateGst.pan
                        }
                    });
                }
            }
        }

        // PAN check: PAN can be duplicate ONLY if isBranchOf is provided
        if (pan && !isBranchOf) {
            const duplicatePan = await User.findOne({ _id: { $ne: vendorId }, role: 'vendor', pan });
            if (duplicatePan) {
                return res.status(409).json({
                    message: `Duplicate PAN detected`,
                    duplicateVendor: {
                        _id: duplicatePan._id,
                        company: duplicatePan.company,
                        email: duplicatePan.email,
                        phone: duplicatePan.phone,
                        gst: duplicatePan.gst,
                        pan: duplicatePan.pan
                    }
                });
            }
        }

        if (gst) vendor.gst = gst;
        if (pan) vendor.pan = pan;
        if (branchAddress) vendor.address = branchAddress;

        if (isBranchOf) {
            vendor.isBranch = true;
            vendor.parentCompany = isBranchOf;
        }

        vendor.isVerified = true;
        vendor.verificationStatus = 'Approved';

        if (!vendor.approvedAt) {
            vendor.approvedAt = new Date();
        }

        await vendor.save();

        const updatedVendor = await User.findById(vendorId).populate('activePlan').populate('parentCompany', 'company gst pan').select('-password');
        res.json({ message: 'Vendor verified successfully', vendor: updatedVendor });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const Setting = require('../models/Setting');

// @desc    Get hold enquiries setting
// @route   GET /api/admin/settings/hold-enquiries
// @access  Private (Admin)
exports.getHoldEnquiriesSetting = async (req, res) => {
    try {
        let setting = await Setting.findOne({ key: 'holdEnquiriesForManualBroadcast' });
        if (!setting) {
            // Default to true if not exists (current behavior)
            setting = await Setting.create({ key: 'holdEnquiriesForManualBroadcast', value: true });
        }
        res.json({ holdEnquiriesForManualBroadcast: setting.value });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Update hold enquiries setting
// @route   PUT /api/admin/settings/hold-enquiries
// @access  Private (Admin)
exports.updateHoldEnquiriesSetting = async (req, res) => {
    try {
        const { value } = req.body;
        let setting = await Setting.findOne({ key: 'holdEnquiriesForManualBroadcast' });
        if (!setting) {
            setting = new Setting({ key: 'holdEnquiriesForManualBroadcast' });
        }
        setting.value = Boolean(value);
        await setting.save();
        res.json({ message: 'Setting updated successfully', holdEnquiriesForManualBroadcast: setting.value });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const RechargeRequest = require('../models/RechargeRequest');
const WalletTransaction = require('../models/WalletTransaction');

exports.getRechargeRequests = async (req, res) => {
    try {
        const requests = await RechargeRequest.find()
            .populate('vendor', 'name company organizationName email phone mobile lsid')
            .sort({ createdAt: -1 });
        res.json(requests);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.updateRechargeRequestStatus = async (req, res) => {
    try {
        const { status, rejectionReason } = req.body;
        const request = await RechargeRequest.findById(req.params.id).populate('vendor');

        if (!request) {
            return res.status(404).json({ message: 'Recharge request not found' });
        }

        if (request.status !== 'Pending') {
            return res.status(400).json({ message: 'Request is already processed' });
        }

        request.status = status;
        if (status === 'Rejected') {
            request.rejectionReason = rejectionReason;
        }

        await request.save();

        if (status === 'Approved') {
            const { processAutoDeductionOnRecharge } = require('../utils/autoDeductService');
            await processAutoDeductionOnRecharge(request.vendor._id || request.vendor, request.amount, 'Bank Transfer');
        }

        res.json({ message: `Recharge request ${status}`, request });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.getUserWalletDetails = async (req, res) => {
    try {
        const user = await User.findById(req.params.id).select('name email company phone walletBalance verificationStatus role');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        const transactions = await WalletTransaction.find({ vendor: user._id })
            .sort({ createdAt: -1 })
            .limit(50);
        res.json({
            user,
            balance: user.walletBalance || 0,
            transactions
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.updateUserWallet = async (req, res) => {
    try {
        const { amount, action, description } = req.body;
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const parsedAmount = parseFloat(amount);
        if (isNaN(parsedAmount) || parsedAmount <= 0) {
            return res.status(400).json({ message: 'Please enter a valid amount greater than 0' });
        }

        const reason = (description || '').trim();
        if (!reason) {
            return res.status(400).json({ message: 'Please provide a reason for this wallet adjustment' });
        }

        const previousBalance = user.walletBalance || 0;

        if (action === 'Credit') {
            user.walletBalance = previousBalance + parsedAmount;
        } else if (action === 'Debit') {
            if (previousBalance < parsedAmount) {
                return res.status(400).json({ 
                    message: `Cannot deduct ₹${parsedAmount.toLocaleString('en-IN')}. Current wallet balance is only ₹${previousBalance.toLocaleString('en-IN')}` 
                });
            }
            user.walletBalance = previousBalance - parsedAmount;
        } else {
            return res.status(400).json({ message: 'Invalid action. Must be Credit or Debit' });
        }

        await user.save();

        const txn = await WalletTransaction.create({
            vendor: user._id, // vendor field acts as generic user field in this schema
            type: action,
            amount: parsedAmount,
            description: reason,
            balanceAfter: user.walletBalance
        });

        // Send real-time notification to vendor
        try {
            const { sendNotification } = require('../utils/notificationService');
            if (typeof sendNotification === 'function') {
                const notifType = action === 'Credit' ? 'success' : 'warning';
                const notifMsg = action === 'Credit' 
                    ? `Admin credited ₹${parsedAmount.toLocaleString('en-IN')} to your wallet. Reason: ${reason}. Current Balance: ₹${user.walletBalance.toLocaleString('en-IN')}`
                    : `Admin deducted ₹${parsedAmount.toLocaleString('en-IN')} from your wallet. Reason: ${reason}. Current Balance: ₹${user.walletBalance.toLocaleString('en-IN')}`;
                await sendNotification(user._id, notifMsg, notifType, '/vendor/wallet-ledger');
            }
        } catch (notifErr) {
            console.error('Notification error on wallet update:', notifErr);
        }

        res.json({ 
            message: `Wallet ${action === 'Credit' ? 'credited' : 'debited'} successfully by ₹${parsedAmount.toLocaleString('en-IN')}`, 
            balance: user.walletBalance,
            transaction: txn
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Get user by email for role update
// @route   GET /api/admin/user-role/:email
// @access  Private Admin
exports.getUserByEmailForRole = async (req, res) => {
    try {
        const { email } = req.params;
        const user = await User.findOne({ email: { $regex: new RegExp(`^${email}$`, 'i') } })
            .select('name email role company');

        if (!user) {
            return res.status(404).json({ message: 'User not found with this email' });
        }

        res.json(user);
    } catch (error) {
        console.error('Error fetching user by email:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Update user role
// @route   PUT /api/admin/user-role
// @access  Private Admin
exports.updateUserRole = async (req, res) => {
    try {
        const { email, newRole } = req.body;

        if (!email || !newRole) {
            return res.status(400).json({ message: 'Email and new role are required' });
        }

        const validRoles = ['customer', 'vendor', 'guest', 'admin'];
        if (!validRoles.includes(newRole)) {
            return res.status(400).json({ message: 'Invalid role specified' });
        }

        const user = await User.findOne({ email: { $regex: new RegExp(`^${email}$`, 'i') } });

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        user.role = newRole;
        await user.save();

        res.json({ message: 'User role updated successfully', user: { name: user.name, email: user.email, role: user.role } });
    } catch (error) {
        console.error('Error updating user role:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// @desc    Get activity logs for a vendor
// @route   GET /api/admin/vendors/:id/activity
// @access  Private (Admin)
exports.getVendorActivity = async (req, res) => {
    try {
        const logs = await ActivityLog.find({ vendorId: req.params.id })
            .populate('performedBy', 'name email role')
            .sort({ createdAt: -1 });
        res.json(logs);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.migrateUserEnquiries = async (req, res) => {
    try {
        const { sourceEmail, targetEmail } = req.body;

        if (!sourceEmail || !targetEmail) {
            return res.status(400).json({ message: 'Source and target emails are required' });
        }

        const sourceUser = await User.findOne({ email: { $regex: new RegExp(`^${sourceEmail}$`, 'i') } });
        const targetUser = await User.findOne({ email: { $regex: new RegExp(`^${targetEmail}$`, 'i') } });

        if (!sourceUser) return res.status(404).json({ message: 'Source user not found' });
        if (!targetUser) return res.status(404).json({ message: 'Target user not found' });

        const result = await Enquiry.updateMany(
            {
                $or: [
                    { client: sourceUser._id },
                    { guestEmail: { $regex: new RegExp(`^${sourceEmail}$`, 'i') } }
                ]
            },
            {
                $set: {
                    client: targetUser._id,
                    guestEmail: targetUser.email
                }
            }
        );

        res.json({ message: 'Migration successful', modifiedCount: result.modifiedCount });
    } catch (error) {
        console.error('Migration error:', error);
        res.status(500).json({ message: 'Server error during migration' });
    }
};

exports.deleteUserAccount = async (req, res) => {
    try {
        const user = await User.findOne({ email: { $regex: new RegExp(`^${req.params.email}$`, 'i') } });
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        await User.findByIdAndDelete(user._id);

        res.json({ message: 'User account deleted successfully' });
    } catch (error) {
        console.error('Delete user error:', error);
        res.status(500).json({ message: 'Server error during user deletion' });
    }
};

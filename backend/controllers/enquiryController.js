const Enquiry = require('../models/Enquiry');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

// Create a new enquiry
exports.createEnquiry = async (req, res) => {
    try {
        const {
            vendor,
            fromLocation,
            toLocation,
            type,
            category,
            airline,
            weightRange,
            truckLoad,
            vehicleType,
            seaLoadType,
            fclStandard,
            fclUnit,
            cbmRange,
            warehouseRateType,
            warehouseStorageType,
            chaServiceType,
            chaCargoType,
            length,
            width,
            height,
            unit,
            quantity,
            handlingType,
            additionalServices,
            deliverySpeed,
            price,
            targetPrice,
            isDirect,
            isBooking,
            excludedVendor,
            clientCreditRequired,
            guestName,
            guestEmail,
            guestPhone,
            guestCompany,
            commodity,
            message,
            attachment,
            shipmentDate
        } = req.body;

        console.log("== CREATE ENQUIRY PAYLOAD ==", req.body);

        // Check for optional token
        let clientId = null;
        const authHeader = req.header("Authorization");
        if (authHeader) {
            try {
                const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : authHeader;
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                clientId = decoded.id;
            } catch (err) {
                // Ignore token error, treat as guest
            }
        }

        let validatedClientId = null;
        if (clientId && mongoose.Types.ObjectId.isValid(clientId)) {
            const User = require('../models/User');
            const exists = await User.findById(clientId);
            if (exists) {
                validatedClientId = clientId;
            }
        }
        const validatedVendorId = (vendor && mongoose.Types.ObjectId.isValid(vendor)) ? vendor : null;
        const validatedExcludedVendorId = (excludedVendor && mongoose.Types.ObjectId.isValid(excludedVendor)) ? excludedVendor : null;

        const User = require('../models/User');
        const bcrypt = require('bcryptjs');
        const { sendGuestAccountCreatedEmail } = require('../services/notificationService');

        let loggedInUser = null;
        if (validatedClientId) {
            loggedInUser = await User.findById(validatedClientId);
        }

        // If guestEmail is provided and differs from logged-in user, use guestEmail to find/create client
        if (guestEmail && (!loggedInUser || loggedInUser.email.toLowerCase() !== guestEmail.toLowerCase())) {
            let guestUser = await User.findOne({ email: guestEmail.toLowerCase() });

            if (!guestUser) {
                const generatedPassword = Math.random().toString(36).slice(-8) + Math.floor(Math.random() * 1000);
                const salt = await bcrypt.genSalt(10);
                const hashedPassword = await bcrypt.hash(generatedPassword, salt);

                guestUser = await User.create({
                    name: guestName || 'Guest User',
                    email: guestEmail.toLowerCase(),
                    phone: guestPhone || '',
                    password: hashedPassword,
                    role: 'customer',
                    company: guestCompany || '',
                    isVerified: true,
                    createdVia: 'enquiry'
                });

                sendGuestAccountCreatedEmail(guestEmail, guestName, generatedPassword)
                    .catch(err => console.error('Error sending guest account email:', err));
            }

            validatedClientId = guestUser._id;
            loggedInUser = guestUser;
        }

        // Customer enquiry creation is unlimited, so no limit check here.

        // Auto-correct isBooking if the client is a vendor (helps when they created it as a guest)
        let finalIsBooking = isBooking || false;
        if (validatedClientId) {
            const clientUser = await User.findById(validatedClientId);
            if (clientUser && clientUser.role === 'vendor') {
                finalIsBooking = true;
            }
        }

        // Sanitize type and category to avoid validation errors
        const sanitizedType = (type && ['air', 'sea', 'land', 'warehouse', 'cha'].includes(type.toLowerCase())) ? type.toLowerCase() : 'air';
        const sanitizedCategory = (category && ['domestic', 'international'].includes(category.toLowerCase())) ? category.toLowerCase() : 'domestic';

        // Fallback for warehouse or CHA enquiries where fromLocation/toLocation might not be explicitly sent
        const finalFromLocation = fromLocation || req.body.location || req.body.city || 'Not Specified';
        const finalToLocation = toLocation || req.body.location || req.body.city || 'Not Specified';

        // Prevent Duplicate Enquiry Submission (Double click prevention within 5 seconds)
        const fiveSecondsAgo = new Date(Date.now() - 5000);
        const duplicateCheckQuery = {
            fromLocation: finalFromLocation,
            toLocation: finalToLocation,
            type: sanitizedType,
            createdAt: { $gte: fiveSecondsAgo }
        };

        if (guestEmail) {
            duplicateCheckQuery.guestEmail = guestEmail;
        } else if (validatedClientId) {
            duplicateCheckQuery.client = validatedClientId;
        }

        let detectedSource = 'web';
        if (req.body.source && req.body.source.toLowerCase() === 'app') {
            detectedSource = 'app';
        }

        if (req.headers['user-agent']) {
            const ua = req.headers['user-agent'].toLowerCase();
            if (ua.includes('dart') || ua.includes('okhttp') || ua.includes('dalvik') || ua.includes('expo') || ua.includes('cfnetwork') || ua.includes('postman') || ua.includes('capacitor')) {
                detectedSource = 'app';
            }
        }

        const originStr = (req.headers.origin || req.headers.referer || '').toLowerCase();
        if (originStr) {
            if (originStr.includes('localhost') || originStr.includes('127.0.0.1') || originStr.includes('capacitor') || originStr.includes('ionic') || originStr.includes('file://')) {
                detectedSource = 'app';
            }
        } else {
            if (!req.body.source || req.body.source.toLowerCase() !== 'web') {
                detectedSource = 'app';
            }
        }

        const recentDuplicate = await Enquiry.findOne(duplicateCheckQuery);
        if (recentDuplicate) {
            return res.status(409).json({
                message: 'Duplicate enquiry detected. Please wait a few seconds before submitting again.',
                enquiry: recentDuplicate
            });
        }

        let isPremiumCustomerLead = false;

        // Evaluate premium status for customers/guests
        if (loggedInUser && loggedInUser.role !== 'admin' && loggedInUser.role !== 'vendor') {
            const emailToCheck = (loggedInUser.email || guestEmail || '').toLowerCase();
            const freeDomains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'live.com', 'aol.com', 'icloud.com', 'mail.com', 'ymail.com', 'proton.me', 'protonmail.com', 'zoho.com'];

            if (emailToCheck.includes('@')) {
                const domain = emailToCheck.split('@')[1];
                if (!freeDomains.includes(domain)) {
                    isPremiumCustomerLead = true;
                }
            }

            if (!isPremiumCustomerLead) {
                const pastEnquiriesCount = await Enquiry.countDocuments({
                    $or: [
                        { client: loggedInUser._id },
                        { guestEmail: new RegExp(`^${emailToCheck}$`, 'i') }
                    ]
                });
                if (pastEnquiriesCount >= 3) {
                    isPremiumCustomerLead = true;
                }
            }
        } else if (!loggedInUser && guestEmail) {
            const emailToCheck = guestEmail.toLowerCase();
            const freeDomains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'live.com', 'aol.com', 'icloud.com', 'mail.com', 'ymail.com', 'proton.me', 'protonmail.com', 'zoho.com'];
            if (emailToCheck.includes('@')) {
                const domain = emailToCheck.split('@')[1];
                if (!freeDomains.includes(domain)) {
                    isPremiumCustomerLead = true;
                }
            }

            if (!isPremiumCustomerLead) {
                const pastEnquiriesCount = await Enquiry.countDocuments({ guestEmail: new RegExp(`^${guestEmail}$`, 'i') });
                if (pastEnquiriesCount >= 3) {
                    isPremiumCustomerLead = true;
                }
            }
        }

        const enquiry = await Enquiry.create({
            client: validatedClientId,
            vendor: validatedVendorId,
            fromLocation: finalFromLocation,
            toLocation: finalToLocation,
            type: sanitizedType,
            category: sanitizedCategory,
            airline,
            weightRange,
            truckLoad,
            vehicleType,
            seaLoadType,
            fclStandard,
            fclUnit,
            cbmRange,
            warehouseRateType,
            warehouseStorageType,
            chaServiceType,
            chaCargoType,
            length,
            width,
            height,
            unit,
            quantity,
            handlingType,
            additionalServices,
            deliverySpeed,
            shipmentDate,
            price,
            targetPrice: targetPrice || null,
            isDirect: isDirect || false,
            isBooking: finalIsBooking,
            excludedVendor: validatedExcludedVendorId,
            clientCreditRequired: clientCreditRequired || false,
            guestName: guestName || '',
            guestEmail: guestEmail || '',
            guestPhone: guestPhone || '',
            guestCompany: guestCompany || '',
            commodity: commodity || '',
            message: message || '',
            attachment: attachment || '',
            status: 'Pending',
            source: detectedSource,
            isPremiumCustomerLead
        });

        // Notifications
        const { sendAdminNotification } = require('../utils/notificationService');
        await sendAdminNotification(`New ${isBooking ? 'Booking' : 'Enquiry'} received from ${fromLocation} to ${toLocation}`, 'info', '/admin/enquiry-management');

        let customerEmail = guestEmail;
        if (validatedClientId) {
            const User = require('../models/User');
            const clientUser = await User.findById(validatedClientId);
            if (clientUser) customerEmail = clientUser.email;
        }

        const { sendEnquiryToVendorAlert, sendEnquiryCustomerConfirmation } = require('../services/notificationService');

        if (customerEmail) {
            sendEnquiryCustomerConfirmation(customerEmail, {
                cargoType: sanitizedType,
                pickupCity: fromLocation,
                destinationCity: toLocation
            }).catch(err => console.error('Error sending customer confirmation email:', err));
        }

        // Vendor notifications
        const { broadcastNow, scheduledTime } = req.body;

        if (broadcastNow) {
            // RM explicitly chose to broadcast now
            await exports.triggerVendorBroadcast(enquiry._id);
        } else if (scheduledTime) {
            // RM explicitly chose to schedule
            const sTime = new Date(scheduledTime);
            enquiry.scheduledBroadcastTime = sTime;
            // Also update createdAt to match scheduled time so it appears fresh when it broadcasts
            await Enquiry.updateOne(
                { _id: enquiry._id },
                { $set: { scheduledBroadcastTime: sTime, createdAt: sTime } }
            );
        } else {
            // Default global settings behavior
            const Setting = require('../models/Setting');
            const autoBroadcastSetting = await Setting.findOne({ key: 'holdEnquiriesForManualBroadcast' });
            const holdForManual = autoBroadcastSetting ? autoBroadcastSetting.value : true;

            if (!holdForManual) {
                // Auto broadcast immediately
                await exports.triggerVendorBroadcast(enquiry._id);
            }
        }

        res.status(201).json(enquiry);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Get enquiries for the vendor
exports.getVendorEnquiries = async (req, res) => {
    try {
        const User = require('../models/User');
        const isAdmin = req.user.id === 'ad0000000000000000000000';
        let currentUser = null;
        let hasActivePlan = true;

        if (isAdmin) {
            currentUser = {
                verificationStatus: 'Approved',
                isVerified: true,
                role: 'admin'
            };
        } else {
            currentUser = await User.findById(req.user.id).populate('activePlan');
            if (!currentUser || (currentUser.verificationStatus !== 'Approved' && currentUser.verificationStatus !== 'Pre Approved' && currentUser.role === 'vendor')) {
                return res.json([]); // Return empty list of leads if vendor is not approved
            }
            hasActivePlan = currentUser.activePlan && currentUser.planEndDate && new Date(currentUser.planEndDate) > new Date();
        }

        const { type } = req.query; // 'my', 'direct', or 'b2b'
        if (type !== 'my' && type !== 'direct' && type !== 'b2b') {
            return res.status(400).json({ message: 'Valid enquiry type ("my", "direct" or "b2b") is required' });
        }

        const isPaidPlan = hasActivePlan && currentUser.activePlan && currentUser.activePlan.price > 0 && (!currentUser.activePlan.name || currentUser.activePlan.name.toLowerCase() !== 'vendor lite');

        // Allowing type=b2b to return totalCount so sidebar badges work for free vendors
        // Frontend VendorEnquiriesTab already blocks the UI for free vendors

        const isBookingFilter = req.query.isBooking === 'true';
        let query = {};

        if (!isAdmin) {
            if (isBookingFilter) {
                // Bookings initiated by the current vendor (acting as client)
                query = {
                    client: req.user.id
                };
                if (type === 'direct' || type === 'b2b') {
                    query.isDirect = true;
                } else if (type === 'my') {
                    query.isDirect = false;
                }
            } else {
                // Enquiries received by the current vendor (acting as provider)
                if (type === 'my') {
                    query = {
                        vendor: req.user.id,
                        isDirect: false,
                        isBroadcasted: true
                    };
                } else if (type === 'direct') {
                    const customerIds = await User.find({ role: 'customer' }).distinct('_id');
                    const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000);

                    const directOrConditions = [
                        { client: { $in: customerIds }, isPremiumCustomerLead: { $ne: true } },
                        { client: null, isPremiumCustomerLead: { $ne: true } },
                        { type: 'land', client: { $ne: req.user.id } } // Includes 'land' enquiries created by vendors
                    ];

                    // Free plan vendors get B2B enquiries and premium customer leads that are > 3 hours old
                    if (!isPaidPlan) {
                        const vendorIds = await User.find({ role: 'vendor' }).distinct('_id');

                        directOrConditions.push({
                            isPremiumCustomerLead: true,
                            createdAt: { $lte: threeHoursAgo }
                        });

                        directOrConditions.push({
                            client: { $in: vendorIds, $ne: req.user.id },
                            type: { $ne: 'land' },
                            createdAt: { $lte: threeHoursAgo }
                        });
                    }

                    // For unpaid vendors: Do not show enquiries reserved exclusively for paid vendors (paidVendorOnly)
                    const paidOnlyCondition = !isPaidPlan ? { paidVendorOnly: { $ne: true } } : {};

                    query = {
                        isDirect: true,
                        isBroadcasted: true,
                        ...paidOnlyCondition,
                        $or: directOrConditions
                    };
                } else if (type === 'b2b') {
                    const vendorIds = await User.find({ role: 'vendor' }).distinct('_id');
                    // For unpaid vendors: Do not show enquiries reserved exclusively for paid vendors
                    const paidOnlyCondition = !isPaidPlan ? { paidVendorOnly: { $ne: true } } : {};

                    query = {
                        isDirect: true,
                        isBroadcasted: true,
                        ...paidOnlyCondition,
                        $or: [
                            { client: { $in: vendorIds, $ne: req.user.id } },
                            { isPremiumCustomerLead: true }
                        ]
                    };
                }
            }
        } else {
            // Admin queries
            if (type === 'my') {
                query = { isDirect: false, isBooking: isBookingFilter };
            } else if (type === 'direct' || type === 'b2b') {
                query = { isDirect: true, isBooking: isBookingFilter };
            }
        }

        // Apply vendor filter date/service logic for direct incoming enquiries
        const isPast549Plan = !isAdmin && hasActivePlan && currentUser?.activePlan && Number(currentUser.activePlan.price) === 449;
        if (!isAdmin && (type === 'direct' || type === 'b2b') && !isBookingFilter && currentUser) {
            // Filter by creation date relative to user approval/creation (or <= planStartDate for ₹549 past-data plan)
            if (isPast549Plan) {
                query.createdAt = { $lte: currentUser.planStartDate || new Date() };
            } else if (currentUser.approvedAt) {
                query.createdAt = { $gte: currentUser.approvedAt };
            } else if (currentUser.createdAt) {
                query.createdAt = { $gte: currentUser.createdAt };
            }

            // Filter by service types if specified
            const acceptedCondition = { responses: { $elemMatch: { vendor: req.user.id, status: { $in: ['Accepted', 'Quoted'] } } } };
            const serviceConditions = [acceptedCondition];

            if (currentUser.services && currentUser.services.length > 0) {
                const mappedServices = currentUser.services.map(s => s.toLowerCase().trim());
                serviceConditions.push({ type: { $in: mappedServices } });
            }

            if (currentUser.unselectedServicesHistory && currentUser.unselectedServicesHistory.length > 0) {
                currentUser.unselectedServicesHistory.forEach(history => {
                    if (history.service) {
                        serviceConditions.push({
                            type: history.service.toLowerCase().trim(),
                            createdAt: { $lt: history.unselectedAt }
                        });
                    }
                });
            }

            if (query.$or) {
                query.$and = query.$and || [];
                query.$and.push({ $or: query.$or });
                query.$and.push({ $or: serviceConditions });
                delete query.$or;
            } else {
                query.$or = serviceConditions;
            }
        }

        // Apply Search Filter
        if (req.query.search) {
            const searchRegex = new RegExp(req.query.search, 'i');
            const searchOr = [
                { fromLocation: searchRegex },
                { toLocation: searchRegex },
                { commodity: searchRegex },
                { type: searchRegex },
                { guestName: searchRegex },
                { guestCompany: searchRegex }
            ];

            if (query.$or) {
                query.$and = query.$and || [];
                query.$and.push({ $or: query.$or });
                query.$and.push({ $or: searchOr });
                delete query.$or;
            } else {
                query.$or = searchOr;
            }
        }

        // Apply Mode Filter
        if (req.query.mode && req.query.mode !== 'all') {
            const requestedMode = req.query.mode.toLowerCase().trim();
            if (query.type && query.type.$in) {
                if (query.type.$in.includes(requestedMode)) {
                    query.type = requestedMode;
                } else {
                    query.type = 'invalid_mode_no_results';
                }
            } else {
                query.type = requestedMode;
            }
        }

        // Apply Date Filter
        if (req.query.filter && req.query.filter !== 'all') {
            const filter = req.query.filter;
            const today = new Date();

            if (filter === '7days') {
                const sevenDaysAgo = new Date(today);
                sevenDaysAgo.setDate(today.getDate() - 7);

                if (query.createdAt && query.createdAt.$gte) {
                    query.createdAt.$gte = new Date(Math.max(sevenDaysAgo, query.createdAt.$gte));
                } else {
                    query.createdAt = { ...query.createdAt, $gte: sevenDaysAgo };
                }
            } else if (filter === '15days') {
                const fifteenDaysAgo = new Date(today);
                fifteenDaysAgo.setDate(today.getDate() - 15);

                if (query.createdAt && query.createdAt.$gte) {
                    query.createdAt.$gte = new Date(Math.max(fifteenDaysAgo, query.createdAt.$gte));
                } else {
                    query.createdAt = { ...query.createdAt, $gte: fifteenDaysAgo };
                }
            } else if (filter === 'thismonth') {
                const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

                if (query.createdAt && query.createdAt.$gte) {
                    query.createdAt.$gte = new Date(Math.max(startOfMonth, query.createdAt.$gte));
                } else {
                    query.createdAt = { ...query.createdAt, $gte: startOfMonth };
                }
            } else if (/^\d{4}-\d{2}$/.test(filter)) { // YYYY-MM
                const [year, month] = filter.split('-');
                const startOfMonth = new Date(parseInt(year), parseInt(month) - 1, 1);
                const endOfMonth = new Date(parseInt(year), parseInt(month), 0, 23, 59, 59, 999);

                if (query.createdAt && query.createdAt.$gte) {
                    query.createdAt.$gte = new Date(Math.max(startOfMonth, query.createdAt.$gte));
                    query.createdAt.$lte = endOfMonth;
                } else {
                    query.createdAt = { ...query.createdAt, $gte: startOfMonth, $lte: endOfMonth };
                }
            }
        }

        // Apply Status Filter
        const rawStatusFilter = req.query.status || req.query.filter;
        if (rawStatusFilter && rawStatusFilter !== 'all') {
            const statusFilter = rawStatusFilter;
            if (type === 'my' || isAdmin) {
                if (statusFilter === 'accepted') {
                    query.status = 'Accepted';
                } else if (statusFilter === 'not_accepted') {
                    query.status = { $ne: 'Accepted' };
                }
            } else if (type === 'direct' || type === 'b2b') {
                if (statusFilter === 'accepted') {
                    const elemMatch = { vendor: req.user.id, status: 'Accepted' };
                    if (req.query.filter && req.query.filter !== 'all' && query.createdAt) {
                        elemMatch.createdAt = query.createdAt;
                        delete query.createdAt;
                    }
                    query.responses = { $elemMatch: elemMatch };
                } else if (statusFilter === 'not_accepted') {
                    query.responses = { $not: { $elemMatch: { vendor: req.user.id, status: 'Accepted' } } };
                }
            }
        }

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        // Hide future scheduled enquiries from vendors
        if (!isAdmin) {
            const scheduleCondition = {
                $or: [
                    { scheduledBroadcastTime: null },
                    { scheduledBroadcastTime: { $exists: false } },
                    { scheduledBroadcastTime: { $lte: new Date() } }
                ]
            };
            if (query.$or) {
                query.$and = query.$and || [];
                query.$and.push({ $or: query.$or });
                query.$and.push(scheduleCondition);
                delete query.$or;
            } else {
                query.$and = query.$and || [];
                query.$and.push(scheduleCondition);
            }
        }

        if (isPast549Plan && !isBookingFilter) {
            const cutoffDate = currentUser.planStartDate || new Date();
            const serviceConds = [{ responses: { $elemMatch: { vendor: req.user.id, status: { $in: ['Accepted', 'Quoted'] } } } }];
            if (currentUser.services && currentUser.services.length > 0) {
                serviceConds.push({ type: { $in: currentUser.services.map(s => s.toLowerCase().trim()) } });
            }
            const combined50 = await Enquiry.find({
                isBroadcasted: true,
                createdAt: { $lte: cutoffDate },
                $or: [
                    { vendor: req.user.id, isDirect: false },
                    { isDirect: true, client: { $ne: req.user.id }, $or: serviceConds }
                ]
            })
                .sort({ createdAt: -1 })
                .limit(50)
                .select('_id')
                .lean();

            query._id = { $in: combined50.map(d => d._id) };
        }

        const totalCount = await Enquiry.countDocuments(query);
        let enquiries = [];

        if (type === 'b2b' && !isAdmin && !isPaidPlan) {
            // SECURE: Free vendors only get the count for the sidebar badge, no actual data
            enquiries = [];
        } else {
            enquiries = await Enquiry.find(query)
                .populate({
                    path: 'client',
                    select: 'name email phone company role activePlan planEndDate',
                    populate: { path: 'activePlan' }
                })
                .populate({
                    path: 'vendor',
                    select: 'name email phone company role activePlan planEndDate',
                    populate: { path: 'activePlan' }
                })
                .populate({
                    path: 'responses.vendor',
                    select: 'name email phone company role activePlan planEndDate',
                    populate: { path: 'activePlan' }
                })
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean();
        }

        let results = enquiries.map(enq => {
            const enqObj = enq;
            if ((type === 'direct' || type === 'b2b') && enq.responses && enq.responses.length > 0 && !isAdmin) {
                const myResponse = enq.responses.find(r => {
                    if (!r.vendor) return false;
                    const vId = r.vendor._id ? r.vendor._id.toString() : r.vendor.toString();
                    return vId.toString() === req.user.id.toString();
                });

                if (myResponse) {
                    enqObj.myResponse = myResponse;
                }
            }
            return enqObj;
        });

        let isLimitReached = false;
        if (!isAdmin && currentUser) {
            let inquiryLimit = 5;
            if (currentUser.customEnquiryLimit || currentUser.inquiryLimit) {
                inquiryLimit = currentUser.customEnquiryLimit || currentUser.inquiryLimit;
            } else if (hasActivePlan && currentUser.activePlan && currentUser.activePlan.inquiryLimit) {
                inquiryLimit = currentUser.activePlan.inquiryLimit;
            }

            let topupLimit = 0;
            if (!currentUser.topupPlanEndDate || new Date(currentUser.topupPlanEndDate) > new Date()) {
                topupLimit = currentUser.topupEnquiryLimit || 0;
            }

            const isPaidPlan = hasActivePlan && currentUser.activePlan && currentUser.activePlan.price > 0;

            let limitStartDate = new Date();
            if (hasActivePlan && Number(currentUser.activePlan?.price) === 449 && currentUser.planStartDate) {
                limitStartDate = new Date(currentUser.planStartDate);
            } else if (!isPaidPlan) {
                // Free Plan: Yearly limit starting from August 1st
                if (limitStartDate.getMonth() < 7) {
                    limitStartDate.setFullYear(limitStartDate.getFullYear() - 1);
                }
                limitStartDate.setMonth(7, 1);
                limitStartDate.setHours(0, 0, 0, 0);
            } else {
                // Paid Plan: Monthly limit
                limitStartDate.setDate(1);
                limitStartDate.setHours(0, 0, 0, 0);
            }

            const acceptedCount = await Enquiry.countDocuments({
                $or: [
                    { vendor: req.user.id, status: { $in: ['Accepted', 'Quoted'] }, updatedAt: { $gte: limitStartDate }, 'responses.vendor': { $ne: req.user.id } },
                    { responses: { $elemMatch: { vendor: req.user.id, status: { $in: ['Accepted', 'Quoted'] }, createdAt: { $gte: limitStartDate } } } }
                ]
            });


            if (acceptedCount >= inquiryLimit && topupLimit <= 0) {
                isLimitReached = true;
                res.setHeader('X-Limit-Reached', 'true');
                res.setHeader('Access-Control-Expose-Headers', 'X-Limit-Reached');
            }
        }

        // Direct listings do not need vendor's own price enrichment
        if (type === 'direct') {
            return res.json({
                data: results,
                currentPage: page,
                totalPages: Math.ceil(totalCount / limit),
                totalCount
            });
        }

        res.json({
            data: results,
            currentPage: page,
            totalPages: Math.ceil(totalCount / limit),
            totalCount
        });
    } catch (error) {
        const fs = require('fs');
        fs.appendFileSync('error.log', `\n[${new Date().toISOString()}] getVendorEnquiries ERROR: ${error.stack}\n`);
        console.error('getVendorEnquiries ERROR:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Update status of enquiry (Accept/Decline/Quote)
exports.updateEnquiryStatus = async (req, res) => {
    try {
        const { status, price, quoteDetails } = req.body;
        if (status && !['Accepted', 'Declined', 'Pending'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        const enquiry = await Enquiry.findById(req.params.id);
        if (!enquiry) {
            return res.status(404).json({ message: 'Enquiry not found' });
        }

        let wasAlreadyAcceptedByThisVendor = false;
        if (enquiry.status === 'Accepted' && enquiry.vendor && enquiry.vendor.toString() === req.user.id) {
            wasAlreadyAcceptedByThisVendor = true;
        }
        const existingResponseForCheck = enquiry.responses.find(r => r.vendor && r.vendor.toString() === req.user.id);
        if (existingResponseForCheck && existingResponseForCheck.status === 'Accepted') {
            wasAlreadyAcceptedByThisVendor = true;
        }

        // --- Monthly Limit Check for Vendors ---
        if (['Accepted', 'Quoted'].includes(status) && (!enquiry.client || enquiry.client.toString() !== req.user.id)) {
            const User = require('../models/User');
            const vendorUser = await User.findById(req.user.id).populate('activePlan');
            const hasActivePlan = vendorUser && vendorUser.activePlan && vendorUser.planEndDate && new Date(vendorUser.planEndDate) > new Date();

            const isPaidPlan = hasActivePlan && vendorUser.activePlan.price > 0;

            let inquiryLimit = 5;
            if (vendorUser.customEnquiryLimit || vendorUser.inquiryLimit) {
                inquiryLimit = vendorUser.customEnquiryLimit || vendorUser.inquiryLimit;
            } else if (hasActivePlan && vendorUser.activePlan && vendorUser.activePlan.inquiryLimit) {
                inquiryLimit = vendorUser.activePlan.inquiryLimit;
            }

            // Check top-up limit if active (or if manually granted without an expiry date)
            let topupLimit = 0;
            if (!vendorUser.topupPlanEndDate || new Date(vendorUser.topupPlanEndDate) > new Date()) {
                topupLimit = vendorUser.topupEnquiryLimit || 0;
            }

            let limitStartDate = new Date();
            if (hasActivePlan && Number(vendorUser.activePlan?.price) === 449 && vendorUser.planStartDate) {
                limitStartDate = new Date(vendorUser.planStartDate);
            } else if (!isPaidPlan) {
                // Free Plan: Yearly limit starting from August 1st
                if (limitStartDate.getMonth() < 7) {
                    limitStartDate.setFullYear(limitStartDate.getFullYear() - 1);
                }
                limitStartDate.setMonth(7, 1);
                limitStartDate.setHours(0, 0, 0, 0);
            } else {
                // Paid Plan: Monthly limit
                limitStartDate.setDate(1);
                limitStartDate.setHours(0, 0, 0, 0);
            }

            let alreadyRespondedThis = false;
            if (enquiry.vendor && enquiry.vendor.toString() === req.user.id && ['Accepted', 'Quoted'].includes(enquiry.status)) {
                alreadyRespondedThis = true;
            }
            const existing = enquiry.responses.find(r => r.vendor && r.vendor.toString() === req.user.id);
            if (existing) alreadyRespondedThis = true;

            if (!alreadyRespondedThis) {
                const vendorObjectId = new mongoose.Types.ObjectId(req.user.id);
                const acceptedCount = await Enquiry.countDocuments({
                    $or: [
                        { vendor: vendorObjectId, status: { $in: ['Accepted', 'Quoted'] }, updatedAt: { $gte: limitStartDate }, 'responses.vendor': { $ne: vendorObjectId } },
                        { responses: { $elemMatch: { vendor: vendorObjectId, status: { $in: ['Accepted', 'Quoted'] }, createdAt: { $gte: limitStartDate } } } }
                    ]
                });

                if (acceptedCount >= inquiryLimit) {
                    if (topupLimit > 0) {
                        // Consume 1 topup limit
                        vendorUser.topupEnquiryLimit -= 1;
                        await vendorUser.save();
                    } else {
                        const period = !isPaidPlan ? 'year' : 'month';
                        return res.status(403).json({
                            message: `${period === 'year' ? 'Yearly' : 'Monthly'} limit reached and top-ups exhausted. Please upgrade your plan or purchase a new top-up.`
                        });
                    }
                }
            }
        }
        // ----------------------------------------

        // If the logged-in user is the client (initiator) of the booking/enquiry
        if (enquiry.client && enquiry.client.toString() === req.user.id) {
            const { targetVendorId } = req.body;
            if (status === 'Accepted' && targetVendorId) {
                const response = enquiry.responses.find(r => r.vendor.toString() === targetVendorId);
                if (response) {
                    response.status = 'Accepted';
                    enquiry.status = 'Accepted';
                    enquiry.vendor = targetVendorId;
                    enquiry.price = response.price;
                    enquiry.quoteDetails = response.quoteDetails;

                    // Set other responses to Declined
                    enquiry.responses.forEach(r => {
                        if (r.vendor.toString() !== targetVendorId) {
                            r.status = 'Declined';
                        }
                    });
                } else {
                    return res.status(400).json({ message: 'Target vendor response not found' });
                }
            } else if (status) {
                enquiry.status = status;
            }
        } else if (enquiry.isDirect && status === 'Accepted') {
            // Push to responses instead of modifying global state
            const existingResponse = enquiry.responses.find(r => {
                if (!r.vendor) return false;
                const vId = r.vendor._id ? r.vendor._id.toString() : r.vendor.toString();
                return vId === req.user.id;
            });
            if (existingResponse) {
                existingResponse.status = status;
                if (price !== undefined && price !== null) existingResponse.price = price;
                if (quoteDetails !== undefined) existingResponse.quoteDetails = quoteDetails;
            } else {
                enquiry.responses.push({
                    vendor: req.user.id,
                    price: price !== undefined ? price : null,
                    quoteDetails: quoteDetails || null,
                    status: status
                });
            }
        } else if (!enquiry.isDirect) {
            if (enquiry.vendor && enquiry.vendor.toString() !== req.user.id) {
                return res.status(403).json({ message: 'Unauthorized status update' });
            }
            if (status) {
                enquiry.status = status;
            }
            if (price !== undefined && price !== null) {
                enquiry.price = price;
            }
            if (quoteDetails !== undefined) {
                enquiry.quoteDetails = quoteDetails;
            }
        }

        await enquiry.save();

        // Notification for Acceptance
        if (status === 'Accepted' && !wasAlreadyAcceptedByThisVendor) {
            const User = require('../models/User');
            const vendorUser = await User.findById(req.user.id);
            let customerEmail = enquiry.guestEmail;
            let customerPhone = enquiry.guestPhone;
            let customerCountry = '';
            let customerName = enquiry.guestName || 'Customer';

            if (enquiry.client) {
                const clientUser = await User.findById(enquiry.client);
                if (clientUser) {
                    customerEmail = clientUser.email;
                    customerPhone = clientUser.phone;
                    customerCountry = clientUser.country || '';

                    let fullName = '';
                    if (clientUser.firstName || clientUser.lastName) {
                        fullName = `${clientUser.firstName || ''} ${clientUser.lastName || ''}`.trim();
                    }
                    customerName = clientUser.company || fullName || clientUser.name || 'Customer';
                }
            }

            const vendorName = vendorUser ? (vendorUser.company || vendorUser.name || 'a Vendor') : 'a Vendor';

            if (customerEmail && vendorUser) {
                const { sendEnquiryAcceptedCustomerAlert } = require('../services/notificationService');
                sendEnquiryAcceptedCustomerAlert(customerEmail, vendorUser.name || vendorUser.company || 'Vendor', {
                    cargoType: enquiry.type,
                }).catch(err => console.error('Error sending Email on accept:', err));
            }

            if (customerPhone) {
                const { sendEnquiryAcceptedWhatsApp } = require('../services/whatsappService');
                const enquiryDetails = {
                    cargoType: enquiry.type,
                    pickupCity: enquiry.fromLocation,
                    destinationCity: enquiry.toLocation
                };
                // Send WhatsApp asynchronously
                sendEnquiryAcceptedWhatsApp(customerPhone, enquiryDetails, vendorName, customerCountry, customerName)
                    .catch(err => console.error('Error sending WhatsApp on accept:', err));
            }
        }

        res.json(enquiry);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Get enquiries for the client/customer
exports.getClientEnquiries = async (req, res) => {
    try {
        const isAdmin = req.user.id === 'ad0000000000000000000000';
        const { type, search, filter, page: pageQuery, limit: limitQuery } = req.query; // 'my' or 'direct'
        let query = {};

        if (!isAdmin) {
            query.client = req.user.id;
        }

        if (type === 'my') {
            query.isDirect = false;
        } else if (type === 'direct') {
            query.isDirect = true;
        }

        if (filter === '7days' || filter === '15days') {
            const days = filter === '7days' ? 7 : 15;
            const pastDate = new Date();
            pastDate.setDate(pastDate.getDate() - days);
            query.createdAt = { $gte: pastDate };
        }

        if (search) {
            const searchRegex = new RegExp(search.trim(), 'i');
            query.$or = [
                { fromLocation: searchRegex },
                { toLocation: searchRegex },
                { commodity: searchRegex },
                { type: searchRegex }
            ];

            if (mongoose.Types.ObjectId.isValid(search.trim())) {
                query.$or.push({ _id: new mongoose.Types.ObjectId(search.trim()) });
            }
        }

        const page = parseInt(pageQuery) || 1;
        const limit = parseInt(limitQuery) || 10;
        const skip = (page - 1) * limit;

        const totalCount = await Enquiry.countDocuments(query);
        const enquiries = await Enquiry.find(query)
            .populate({
                path: 'vendor',
                select: 'name email phone company role activePlan planEndDate',
                populate: { path: 'activePlan' }
            })
            .populate({
                path: 'responses.vendor',
                select: 'name email phone company role activePlan planEndDate',
                populate: { path: 'activePlan' }
            })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        res.json({
            data: enquiries,
            currentPage: page,
            totalPages: Math.ceil(totalCount / limit),
            totalCount
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Get stats for Vendor Dashboard efficiently
// Get stats for Vendor Dashboard efficiently
exports.getVendorStats = async (req, res) => {
    try {
        const isAdmin = req.user.id === 'ad0000000000000000000000';
        const User = require('../models/User');
        let currentUser = null;

        if (isAdmin) {
            currentUser = { role: 'admin' };
        } else {
            currentUser = await User.findById(req.user.id).populate('activePlan');
            if (!currentUser || (currentUser.verificationStatus !== 'Approved' && currentUser.verificationStatus !== 'Pre Approved' && currentUser.role === 'vendor')) {
                return res.json({
                    myEnquiries: { total: 0, accepted: 0, locked: 0, rejected: 0, declined: 0 },
                    directEnquiries: { total: 0, accepted: 0, locked: 0, rejected: 0, declined: 0 },
                    b2bEnquiries: { total: 0, accepted: 0, locked: 0, rejected: 0, declined: 0 },
                    myBookings: { total: 0, accepted: 0, declined: 0, upcomingPaymentDue: 0, dueIn5Days: 0 },
                    directBookings: { total: 0, accepted: 0, declined: 0, upcomingPaymentDue: 0, dueIn5Days: 0 }
                });
            }
        }

        const vendorIdsForB2b = !isAdmin ? await User.find({ role: 'vendor' }).distinct('_id') : [];

        const buildQuery = (type, isBookingFilter) => {
            let query = {};
            if (!isAdmin) {
                if (isBookingFilter) {
                    // Vendor acting as client (B2B). They should see their own created bookings immediately.
                    query = { client: new mongoose.Types.ObjectId(req.user.id), isDirect: type === 'direct' };
                } else {
                    if (type === 'my') {
                        // Enquiries targeted specifically to this vendor. Only visible if broadcasted.
                        query = { vendor: new mongoose.Types.ObjectId(req.user.id), isDirect: false, isBroadcasted: true };
                    } else if (type === 'b2b') {
                        const hasActivePlan = currentUser.activePlan && currentUser.planEndDate && new Date(currentUser.planEndDate) > new Date();
                        const isPaid = hasActivePlan && currentUser.activePlan && currentUser.activePlan.price > 0 && (!currentUser.activePlan.name || currentUser.activePlan.name.toLowerCase() !== 'vendor lite');
                        const paidOnlyCondition = !isPaid ? { paidVendorOnly: { $ne: true } } : {};

                        query = {
                            isDirect: true,
                            isBroadcasted: true,
                            ...paidOnlyCondition,
                            $or: [
                                { client: { $in: vendorIdsForB2b, $ne: new mongoose.Types.ObjectId(req.user.id) } },
                                { isPremiumCustomerLead: true }
                            ]
                        };
                    } else {
                        // Marketplace enquiries. Only visible if broadcasted.
                        const hasActivePlan = currentUser.activePlan && currentUser.planEndDate && new Date(currentUser.planEndDate) > new Date();
                        const isPaid = hasActivePlan && currentUser.activePlan && currentUser.activePlan.price > 0 && (!currentUser.activePlan.name || currentUser.activePlan.name.toLowerCase() !== 'vendor lite');
                        const paidOnlyCondition = !isPaid ? { paidVendorOnly: { $ne: true } } : {};

                        query = { isDirect: true, client: { $nin: vendorIdsForB2b, $ne: new mongoose.Types.ObjectId(req.user.id) }, isPremiumCustomerLead: { $ne: true }, isBroadcasted: true, ...paidOnlyCondition };
                    }
                }
            } else {
                query = { isDirect: type === 'direct' || type === 'b2b', isBooking: isBookingFilter };
            }

            if (!isAdmin && (type === 'direct' || type === 'b2b') && !isBookingFilter && currentUser) {
                const hasActivePlanStat = currentUser.activePlan && currentUser.planEndDate && new Date(currentUser.planEndDate) > new Date();
                const isPast549Stat = hasActivePlanStat && Number(currentUser.activePlan?.price) === 449;
                if (isPast549Stat) {
                    query.createdAt = { $lte: currentUser.planStartDate || new Date() };
                } else if (currentUser.approvedAt) {
                    query.createdAt = { $gte: currentUser.approvedAt };
                } else if (currentUser.createdAt) {
                    query.createdAt = { $gte: currentUser.createdAt };
                }

                const acceptedCondition = { responses: { $elemMatch: { vendor: req.user.id, status: { $in: ['Accepted', 'Quoted'] } } } };
                const serviceConditions = [acceptedCondition];

                if (currentUser.services && currentUser.services.length > 0) {
                    const mappedServices = currentUser.services.map(s => s.toLowerCase().trim());
                    serviceConditions.push({ type: { $in: mappedServices } });
                }

                if (currentUser.unselectedServicesHistory && currentUser.unselectedServicesHistory.length > 0) {
                    currentUser.unselectedServicesHistory.forEach(history => {
                        if (history.service) {
                            serviceConditions.push({
                                type: history.service.toLowerCase().trim(),
                                createdAt: { $lt: history.unselectedAt }
                            });
                        }
                    });
                }

                if (query.$or) {
                    query.$and = query.$and || [];
                    query.$and.push({ $or: query.$or });
                    query.$and.push({ $or: serviceConditions });
                    delete query.$or;
                } else {
                    query.$or = serviceConditions;
                }
            }

            // Hide future scheduled enquiries from vendors
            if (!isAdmin) {
                query.$and = query.$and || [];
                query.$and.push({
                    $or: [
                        { scheduledBroadcastTime: null },
                        { scheduledBroadcastTime: { $exists: false } },
                        { scheduledBroadcastTime: { $lte: new Date() } }
                    ]
                });
            }

            // Date filter moved to individual pipeline stages to separate 'Total' (createdAt) and 'Accepted' (action date).
            return query;
        };

        let startDate = null;
        let endDate = null;
        if (req.query.startDate && req.query.endDate) {
            startDate = new Date(req.query.startDate);
            endDate = new Date(req.query.endDate);
            endDate.setHours(23, 59, 59, 999);
        }

        const enqPipeline = (query, type) => [
            { $match: query },
            {
                $project: {
                    vendor: 1,
                    isLocked: 1,
                    isDirect: 1,
                    status: 1,
                    createdAt: 1,
                    updatedAt: 1,
                    myResponse: {
                        $cond: {
                            if: { $eq: [isAdmin, false] },
                            then: {
                                $first: {
                                    $filter: {
                                        input: { $ifNull: ["$responses", []] },
                                        as: "r",
                                        cond: { $eq: ["$$r.vendor", new mongoose.Types.ObjectId(req.user.id)] }
                                    }
                                }
                            },
                            else: null
                        }
                    }
                }
            },
            {
                $project: {
                    vendor: 1,
                    isLocked: 1,
                    isDirect: 1,
                    status: 1,
                    createdAt: 1,
                    updatedAt: 1,
                    myResponse: 1,
                    actionDate: {
                        $cond: {
                            if: { $eq: ["$isDirect", true] },
                            then: { $ifNull: ["$myResponse.createdAt", { $ifNull: ["$updatedAt", "$createdAt"] }] },
                            else: { $ifNull: ["$updatedAt", "$createdAt"] }
                        }
                    },
                    isMyResponseAccepted: {
                        $cond: {
                            if: { $eq: [isAdmin, false] },
                            then: {
                                $cond: {
                                    if: { $eq: ["$isDirect", true] },
                                    then: { $eq: ["$myResponse.status", "Accepted"] },
                                    else: { $eq: ["$status", "Accepted"] }
                                }
                            },
                            else: { $eq: ["$status", "Accepted"] }
                        }
                    },
                    isMyResponseDeclined: {
                        $cond: {
                            if: { $eq: [isAdmin, false] },
                            then: {
                                $cond: {
                                    if: { $eq: ["$isDirect", true] },
                                    then: { $eq: ["$myResponse.status", "Declined"] },
                                    else: { $eq: ["$status", "Declined"] }
                                }
                            },
                            else: { $eq: ["$status", "Declined"] }
                        }
                    }
                }
            },
            {
                $group: {
                    _id: null,
                    locked: { $sum: { $cond: ["$isLocked", 1, 0] } },
                    total: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $not: ["$isLocked"] },
                                        startDate ? { $gte: ["$createdAt", startDate] } : true,
                                        endDate ? { $lte: ["$createdAt", endDate] } : true
                                    ]
                                },
                                1, 0
                            ]
                        }
                    },
                    accepted: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $not: ["$isLocked"] },
                                        "$isMyResponseAccepted",
                                        startDate ? { $gte: ["$actionDate", startDate] } : true,
                                        endDate ? { $lte: ["$actionDate", endDate] } : true
                                    ]
                                },
                                1, 0
                            ]
                        }
                    },
                    declined: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $not: ["$isLocked"] },
                                        "$isMyResponseDeclined",
                                        startDate ? { $gte: ["$actionDate", startDate] } : true,
                                        endDate ? { $lte: ["$actionDate", endDate] } : true
                                    ]
                                },
                                1, 0
                            ]
                        }
                    },
                    rejected: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $not: ["$isLocked"] },
                                        { $not: ["$isMyResponseAccepted"] },
                                        { $not: ["$isMyResponseDeclined"] },
                                        startDate ? { $gte: ["$createdAt", startDate] } : true,
                                        endDate ? { $lte: ["$createdAt", endDate] } : true
                                    ]
                                },
                                1, 0
                            ]
                        }
                    }
                }
            },
            {
                $project: {
                    locked: 1,
                    total: 1,
                    accepted: 1,
                    declined: 1,
                    rejected: 1
                }
            }
        ];

        const bkgPipeline = (query) => [
            { $match: query },
            { $match: { isLocked: { $ne: true } } },
            ...(startDate ? [{ $match: { createdAt: { $gte: startDate, $lte: endDate } } }] : []),
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    accepted: { $sum: { $cond: [{ $in: ["$status", ["Accepted", "Confirmed", "Delivered"]] }, 1, 0] } },
                    declined: { $sum: { $cond: [{ $eq: ["$status", "Declined"] }, 1, 0] } },
                    rejected: { $sum: { $cond: [{ $not: { $in: ["$status", ["Accepted", "Confirmed", "Delivered", "Declined"]] } }, 1, 0] } },
                    upcomingPaymentDue: { $sum: { $cond: [{ $in: ["$status", ["Accepted", "Confirmed", "Delivered"]] }, "$price", 0] } },
                    dueIn5Days: { $sum: { $cond: [{ $eq: ["$status", "Pending"] }, "$price", 0] } }
                }
            },
            {
                $project: {
                    total: 1,
                    accepted: 1,
                    declined: 1,
                    upcomingPaymentDue: 1,
                    dueIn5Days: 1,
                    rejected: 1
                }
            }
        ];

        const Enquiry = require('../models/Enquiry');

        const [myEnqsRes, directEnqsRes, b2bEnqsRes, myBkgsRes, directBkgsRes] = await Promise.all([
            Enquiry.aggregate(enqPipeline(buildQuery('my', false), 'my')),
            Enquiry.aggregate(enqPipeline(buildQuery('direct', false), 'direct')),
            Enquiry.aggregate(enqPipeline(buildQuery('b2b', false), 'direct')),
            Enquiry.aggregate(bkgPipeline(buildQuery('my', true))),
            Enquiry.aggregate(bkgPipeline(buildQuery('direct', true)))
        ]);

        const defaultEnqStats = { total: 0, accepted: 0, locked: 0, rejected: 0, declined: 0 };
        const defaultBkgStats = { total: 0, accepted: 0, declined: 0, upcomingPaymentDue: 0, dueIn5Days: 0 };

        res.json({
            myEnquiries: myEnqsRes.length > 0 ? { ...defaultEnqStats, ...myEnqsRes[0] } : defaultEnqStats,
            directEnquiries: directEnqsRes.length > 0 ? { ...defaultEnqStats, ...directEnqsRes[0] } : defaultEnqStats,
            b2bEnquiries: b2bEnqsRes.length > 0 ? { ...defaultEnqStats, ...b2bEnqsRes[0] } : defaultEnqStats,
            myBookings: myBkgsRes.length > 0 ? { ...defaultBkgStats, ...myBkgsRes[0] } : defaultBkgStats,
            directBookings: directBkgsRes.length > 0 ? { ...defaultBkgStats, ...directBkgsRes[0] } : defaultBkgStats
        });

    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Helper function to trigger the broadcast to vendors
const triggerVendorBroadcast = async (enquiryId) => {
    try {
        const Enquiry = require('../models/Enquiry');
        const enquiry = await Enquiry.findById(enquiryId);
        if (!enquiry) return;

        const isBooking = enquiry.isBooking;
        const sanitizedType = enquiry.type;
        const fromLocation = enquiry.fromLocation;
        const toLocation = enquiry.toLocation;
        const weightRange = enquiry.weightRange;
        const isDirect = enquiry.isDirect;
        const validatedVendorId = enquiry.vendor;

        if (validatedVendorId) {
            const { sendNotification } = require('../utils/notificationService');
            const { sendEnquiryToVendorAlert } = require('../services/notificationService');

            // Send In-App Notification to Vendor (Bell Notification)
            sendNotification(
                validatedVendorId,
                `New direct ${isBooking ? 'booking' : 'enquiry'} received for ${sanitizedType} freight from ${fromLocation} to ${toLocation}`,
                'info',
                isBooking ? '/vendor/my-bookings' : '/vendor/my-enquiries'
            ).catch(err => console.error('Error sending vendor bell notification:', err));

            const User = require('../models/User');
            User.findById(validatedVendorId).populate('activePlan').then(vendorUser => {
                if (vendorUser) {
                    sendEnquiryToVendorAlert(vendorUser.email, {
                        cargoType: sanitizedType,
                        pickupCity: fromLocation,
                        destinationCity: toLocation,
                        weight: weightRange || 'N/A',
                        volume: 'N/A'
                    }).catch(err => console.error('Error sending vendor email:', err));

                    if (vendorUser.phone) {
                        const { sendNewEnquiryVendorWhatsApp } = require('../services/whatsappService');
                        const vendorName = vendorUser.company || vendorUser.name || 'Vendor';
                        sendNewEnquiryVendorWhatsApp(vendorUser.phone, {
                            cargoType: sanitizedType,
                            pickupCity: fromLocation,
                            destinationCity: toLocation
                        }, vendorName, vendorUser.country || '')
                            .catch(err => console.error('Error sending vendor new enquiry WhatsApp:', err));

                        // Check if vendor has an active paid plan for SMS
                        const hasActivePlan = vendorUser.activePlan && vendorUser.planEndDate && new Date(vendorUser.planEndDate) > new Date();
                        const isPaidPlan = hasActivePlan && vendorUser.activePlan.price > 0 && (!vendorUser.activePlan.name || vendorUser.activePlan.name.toLowerCase() !== 'vendor lite');
                        // If this enquiry is re-posted exclusively for paid vendors, strictly skip non-paid vendors
                    if (enquiry.paidVendorOnly && !isPaidPlan) {
                        return; // skip unpaid vendor
                    }

                    if (isPaidPlan) {
                            const { sendNewEnquiryVendorSMS } = require('../services/notificationService');
                            sendNewEnquiryVendorSMS(vendorUser.phone, vendorName, {
                                cargoType: sanitizedType,
                                pickupCity: fromLocation,
                                destinationCity: toLocation
                            }).catch(err => console.error('Error sending direct SMS to paid vendor:', err));
                        }
                    }
                }
            }).catch(err => console.error('Error looking up vendor user for email/SMS:', err));
        } else if (isDirect) {
            // This is a marketplace broadcast enquiry
            const { broadcastVendorNotification } = require('../utils/notificationService');
            broadcastVendorNotification(
                `New marketplace ${isBooking ? 'booking' : 'enquiry'} broadcasted for ${sanitizedType} freight from ${fromLocation} to ${toLocation}`,
                'info',
                isBooking ? '/vendor/direct-booking' : '/vendor/direct-enquiries',
                sanitizedType
            ).catch(err => console.error('Error broadcasting vendor bell notification:', err));

            // Also broadcast emails to eligible vendors
            const User = require('../models/User');
            const query = { role: 'vendor', verificationStatus: 'Approved' };

            User.find(query).populate('activePlan').then(vendors => {
                const { sendNewEnquiryVendorWhatsApp } = require('../services/whatsappService');
                const { sendNewEnquiryVendorSMS } = require('../services/notificationService');
                const { sendEnquiryToVendorAlert } = require('../services/notificationService');

                vendors.forEach(vendorUser => {
                    // Filter by service type
                    if (!vendorUser.services || vendorUser.services.length === 0) {
                        return; // skip this vendor if they haven't selected any service type
                    }

                    const mappedServices = vendorUser.services.map(s => s.toLowerCase().trim());
                    if (!mappedServices.includes(sanitizedType)) {
                        return; // skip this vendor if their services do not match the enquiry type
                    }

                    // Check if vendor has an active paid plan
                    const hasActivePlan = vendorUser.activePlan && vendorUser.planEndDate && new Date(vendorUser.planEndDate) > new Date();
                    const isPaidPlan = hasActivePlan && vendorUser.activePlan.price > 0 && (!vendorUser.activePlan.name || vendorUser.activePlan.name.toLowerCase() !== 'vendor lite');

                    // Match "China", "(CNxxx)" port codes, or common Chinese port cities
                    const chinaRegex = /china|\(CN[A-Z]{3}\)|shenzhen|shanghai|ningbo|qingdao|guangzhou|xiamen|dalian|tianjin/i;
                    const isChinaEnquiry = chinaRegex.test(fromLocation) || chinaRegex.test(toLocation);

                    const isChinaVendor = (vendorUser.country && /china/i.test(vendorUser.country)) || (vendorUser.serviceLocations && vendorUser.serviceLocations.some(loc => chinaRegex.test(loc)));
                    const isFreeChinaVendor = !isPaidPlan && isChinaEnquiry && isChinaVendor;

                    // If this enquiry is re-posted exclusively for paid vendors, strictly skip non-paid vendors
                    if (enquiry.paidVendorOnly && !isPaidPlan) {
                        return; // skip unpaid vendor
                    }

                    if (isPaidPlan) {
                        if (vendorUser.email) {
                            sendEnquiryToVendorAlert(vendorUser.email, {
                                cargoType: sanitizedType,
                                pickupCity: fromLocation,
                                destinationCity: toLocation,
                                weight: weightRange || 'N/A',
                                volume: 'N/A'
                            }).catch(err => console.error('Error sending broadcast email to paid vendor:', err));
                        }

                        if (vendorUser.phone) {
                            const vendorName = vendorUser.company || vendorUser.name || 'Vendor';
                            sendNewEnquiryVendorWhatsApp(vendorUser.phone, {
                                cargoType: sanitizedType,
                                pickupCity: fromLocation,
                                destinationCity: toLocation
                            }, vendorName, vendorUser.country || '')
                                .catch(err => console.error('Error sending broadcast WhatsApp to paid vendor:', err));

                            sendNewEnquiryVendorSMS(vendorUser.phone, vendorName, {
                                cargoType: sanitizedType,
                                pickupCity: fromLocation,
                                destinationCity: toLocation
                            }).catch(err => console.error('Error sending broadcast SMS to paid vendor:', err));
                        }
                    } else if (isFreeChinaVendor) {
                        if (vendorUser.phone) {
                            const vendorName = vendorUser.company || vendorUser.name || 'Vendor';
                            console.log(`[CHINA VENDOR WHATSAPP] Skipped WhatsApp to free China vendor as per request: ${vendorName} (${vendorUser.email}) - Phone: ${vendorUser.phone}`);
                            // sendNewEnquiryVendorWhatsApp(vendorUser.phone, {
                            //     cargoType: sanitizedType,
                            //     pickupCity: fromLocation,
                            //     destinationCity: toLocation
                            // }, vendorName, vendorUser.country || '')
                            //     .then(() => console.log(`[CHINA VENDOR WHATSAPP] Successfully sent to ${vendorName}`))
                            //     .catch(err => console.error(`[CHINA VENDOR WHATSAPP] Error sending to ${vendorName}:`, err));
                        } else {
                            console.log(`[CHINA VENDOR WHATSAPP] Skipped free China vendor (No phone number): ${vendorUser.company || vendorUser.name}`);
                        }
                    }
                });
            }).catch(err => console.error('Error looking up vendors for broadcast email:', err));
        }

        enquiry.isBroadcasted = true;
        enquiry.createdAt = new Date(); // Update creation date to release date
        await enquiry.save();
    } catch (error) {
        console.error('Error triggering vendor broadcast:', error);
    }
};

exports.triggerVendorBroadcast = triggerVendorBroadcast;

exports.broadcastEnquiry = async (req, res) => {
    try {
        if (req.user && req.user.id !== 'ad0000000000000000000000' && req.user.role !== 'admin' && req.user.role !== 'rm' && req.user.role !== 'RM') {
            return res.status(403).json({ message: 'Unauthorized' });
        }
        const { id } = req.params;
        const Enquiry = require('../models/Enquiry');
        const enquiry = await Enquiry.findById(id);
        if (!enquiry) {
            return res.status(404).json({ message: 'Enquiry not found' });
        }
        if (enquiry.isBroadcasted) {
            return res.status(400).json({ message: 'Already broadcasted' });
        }

        await triggerVendorBroadcast(id);
        res.json({ message: 'Broadcast triggered successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.scheduleEnquiry = async (req, res) => {
    try {
        if (req.user && req.user.id !== 'ad0000000000000000000000' && req.user.role !== 'admin' && req.user.role !== 'rm' && req.user.role !== 'RM') {
            return res.status(403).json({ message: 'Unauthorized' });
        }
        const { id } = req.params;
        const { scheduledTime } = req.body;
        const Enquiry = require('../models/Enquiry');
        const enquiry = await Enquiry.findById(id);
        if (!enquiry) {
            return res.status(404).json({ message: 'Enquiry not found' });
        }
        if (enquiry.isBroadcasted) {
            return res.status(400).json({ message: 'Already broadcasted' });
        }

        const sTime = new Date(scheduledTime);
        await Enquiry.updateOne(
            { _id: enquiry._id },
            { $set: { scheduledBroadcastTime: sTime, createdAt: sTime } }
        );
        res.json({ message: 'Broadcast scheduled successfully', scheduledTime: sTime });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

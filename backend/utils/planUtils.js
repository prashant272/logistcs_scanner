const User = require('../models/User');
const Plan = require('../models/Plan');

/**
 * Look up the ₹0 Free Plan document for a given userType (default 'vendor').
 */
const getDefaultFreePlan = async (userType = 'vendor') => {
    if (userType !== 'vendor') return null;
    let freePlan = await Plan.findOne({ price: 0, userType: 'vendor', status: 'Active' });
    if (!freePlan) {
        freePlan = await Plan.findOne({ price: 0, userType: 'vendor' });
    }
    return freePlan;
};

/**
 * Check if a user's plan is active and not expired.
 */
const isPlanNotExpired = (user) => {
    if (!user || !user.activePlan) return false;
    if (!user.planEndDate) {
        // A ₹0 free plan with no expiry date is always valid; paid plans require planEndDate
        const price = typeof user.activePlan === 'object' ? Number(user.activePlan.price) : 0;
        return price === 0;
    }
    return new Date(user.planEndDate) > new Date();
};

/**
 * Check if a user currently has an active, non-expired paid plan (price > 0, excluding Vendor Lite).
 */
const isActivePaidVendor = (user) => {
    if (!isPlanNotExpired(user)) return false;
    const plan = user.activePlan;
    if (!plan || typeof plan !== 'object') return false;
    return Number(plan.price) > 0 && (!plan.name || plan.name.toLowerCase() !== 'vendor lite');
};

/**
 * Mutates a Mongoose User document in-memory if its plan or top-up has expired.
 * Downgrades expired vendors to the ₹0 Free Plan (if provided).
 * Returns true if any field was modified.
 */
const clearExpiredPlanOnUserDoc = (user, freePlanDoc = null) => {
    if (!user) return false;
    const now = new Date();
    let changed = false;

    if (user.activePlan && user.planEndDate && new Date(user.planEndDate) <= now) {
        if (user.role === 'vendor' && freePlanDoc) {
            user.activePlan = freePlanDoc._id || freePlanDoc;
            user.planStartDate = now;
            user.planEndDate = null;
        } else {
            user.activePlan = null;
            user.planStartDate = null;
            user.planEndDate = null;
        }
        changed = true;
    }

    if (user.topupPlanEndDate && new Date(user.topupPlanEndDate) <= now && (user.topupEnquiryLimit || 0) > 0) {
        user.topupEnquiryLimit = 0;
        user.topupPlanEndDate = null;
        changed = true;
    }

    return changed;
};

/**
 * Bulk-expires all outdated plans and top-up limits in MongoDB.
 * Expired vendors are moved to the ₹0 FREE plan.
 */
const expireAllOutdatedPlans = async () => {
    const now = new Date();
    const freePlan = await getDefaultFreePlan('vendor');
    const freePlanId = freePlan ? freePlan._id : null;

    const vendorFilter = {
        role: 'vendor',
        activePlan: freePlanId ? { $nin: [null, freePlanId] } : { $ne: null },
        planEndDate: { $lte: now, $ne: null }
    };

    const vendorPlanResult = await User.updateMany(
        vendorFilter,
        {
            $set: {
                activePlan: freePlanId,
                planStartDate: freePlanId ? now : null,
                planEndDate: null
            }
        }
    );

    const otherPlanResult = await User.updateMany(
        {
            role: { $ne: 'vendor' },
            activePlan: { $ne: null },
            planEndDate: { $lte: now, $ne: null }
        },
        {
            $set: {
                activePlan: null,
                planStartDate: null,
                planEndDate: null
            }
        }
    );

    const topupResult = await User.updateMany(
        {
            topupPlanEndDate: { $lte: now, $ne: null },
            topupEnquiryLimit: { $gt: 0 }
        },
        {
            $set: {
                topupEnquiryLimit: 0,
                topupPlanEndDate: null
            }
        }
    );

    return {
        expiredPlansCount: (vendorPlanResult.modifiedCount || 0) + (otherPlanResult.modifiedCount || 0),
        expiredTopupsCount: topupResult.modifiedCount || 0,
        assignedFreePlanId: freePlanId ? freePlanId.toString() : null
    };
};

module.exports = {
    getDefaultFreePlan,
    isPlanNotExpired,
    isActivePaidVendor,
    clearExpiredPlanOnUserDoc,
    expireAllOutdatedPlans
};

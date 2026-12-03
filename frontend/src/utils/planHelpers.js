/**
 * Shared helpers for validating plan active status and formatting plan dates.
 */

export const isPlanActive = (user) => {
  if (!user?.activePlan) return false;
  if (user.planEndDate && new Date(user.planEndDate) <= new Date()) return false;
  return true;
};

export const isAnyActivePaidPlan = (user) => {
  if (!isPlanActive(user)) return false;
  const plan = user.activePlan;
  return Boolean(plan && typeof plan === 'object' && Number(plan.price) > 0);
};

export const isActivePaidPlan = (user) => {
  if (!isAnyActivePaidPlan(user)) return false;
  const name = user.activePlan?.name;
  return !name || name.toLowerCase() !== 'vendor lite';
};

export const formatPlanDate = (dateStr) => {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export function getServiceEligibility(payload) {
    const data = payload?.data;
    const kycApproved = data?.kyc?.isApproved === true;
    const subscriptionActive = data?.subscription?.hasActiveSubscription === true;
    const permitted = data?.permissions?.canCreateService === true;
    const allowed = payload?.success === true && kycApproved && subscriptionActive && permitted;
    const messages = Array.isArray(data?.blockers)
        ? data.blockers.map((blocker) => blocker?.message).filter((message) => typeof message === 'string' && message.trim())
        : [];

    if (!kycApproved) messages.push('Your KYC must be approved before you can add services.');
    if (!subscriptionActive) messages.push('An active subscription is required to add services.');
    if (!allowed && messages.length === 0) messages.push('Your account cannot create services at this time.');

    const redirectPath = data?.kyc?.isApproved === false
        ? '/dashboard/agent'
        : kycApproved && data?.subscription?.hasActiveSubscription === false
            ? '/agent/pricing'
            : null;

    return { allowed, message: [...new Set(messages)].join('\n'), redirectPath };
}

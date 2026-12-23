export async function purchaseSubscriptionPlan({ api, loadRazorpay, openRazorpay, planId, planName }) {
    await loadRazorpay();
    const response = await api.post('/vendor/subscriptions/checkout', { planId, autoRenew: false });
    const payload = response.data;
    if (payload?.success === false) throw new Error(payload.message || 'Checkout was not successful.');

    const data = payload?.data ?? payload;
    const order = data?.paymentOrder ?? data?.order ?? payload?.paymentOrder;
    const orderId = data?.orderId ?? data?.paymentOrderId ?? data?.payment_order_id
        ?? payload?.paymentOrderId ?? payload?.payment_order_id ?? order?.id ?? order?._id;
    if (!orderId || (typeof orderId !== 'string' && typeof orderId !== 'number')) {
        throw new Error('Checkout did not return a payment order ID. Please contact support before retrying.');
    }

    let verificationPayload;
    if (data?.paymentRequired !== false) {
        const payment = data?.checkout;
        if (String(payment?.provider || '').toUpperCase() !== 'RAZORPAY' || !payment?.publicKey
            || !payment?.providerOrderId || !payment?.currency
            || !Number.isSafeInteger(payment?.amountInPaise) || payment.amountInPaise <= 0) {
            throw new Error('Checkout did not return valid Razorpay payment details. Please check your payment orders before retrying.');
        }
        const result = await openRazorpay(payment, planName || 'Subscription plan');
        if (!result?.razorpay_payment_id || !result?.razorpay_signature) {
            throw new Error('Razorpay did not return payment verification details. Please check your payment orders before retrying.');
        }
        verificationPayload = { providerPaymentId: result.razorpay_payment_id, signature: result.razorpay_signature };
    }

    const verification = await api.post(`/payments/orders/${encodeURIComponent(orderId)}/verify`, verificationPayload);
    if (verification.data?.success === false) throw new Error(verification.data.message || 'Payment verification was not successful.');
    return verification.data;
}

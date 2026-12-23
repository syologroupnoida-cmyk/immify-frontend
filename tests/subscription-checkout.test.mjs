import test from 'node:test';
import assert from 'node:assert/strict';
import { purchaseSubscriptionPlan } from '../src/util/subscriptionCheckout.mjs';

const checkout = {
    success: true,
    data: {
        orderId: 'add16bd4-e4a0-4d82-b1aa-0ce2dcfdb861',
        paymentRequired: true,
        checkout: { provider: 'RAZORPAY', publicKey: 'rzp_test_key', providerOrderId: 'order_example', amountInPaise: 29900, currency: 'INR' },
    },
};

test('opens Razorpay and verifies the returned payment against the application order', async () => {
    const calls = [];
    const api = { post: async (...args) => { calls.push(args); return { data: calls.length === 1 ? checkout : { success: true } }; } };
    let loaded = false;
    const result = await purchaseSubscriptionPlan({
        api, planId: 'plan-1', planName: 'Starter',
        loadRazorpay: async () => { loaded = true; },
        openRazorpay: async (payment, description) => {
            assert.ok(loaded);
            assert.deepEqual(payment, checkout.data.checkout);
            assert.equal(description, 'Starter');
            return { razorpay_payment_id: 'pay_123', razorpay_signature: 'signature' };
        },
    });
    assert.deepEqual(calls, [
        ['/vendor/subscriptions/checkout', { planId: 'plan-1', autoRenew: false }],
        ['/payments/orders/add16bd4-e4a0-4d82-b1aa-0ce2dcfdb861/verify', { providerPaymentId: 'pay_123', signature: 'signature' }],
    ]);
    assert.equal(result.success, true);
});

test('does not verify when Razorpay is cancelled or payment details are invalid', async () => {
    for (const invalid of [false, true]) {
        const calls = [];
        const api = { post: async (...args) => { calls.push(args); return { data: invalid ? { ...checkout, data: { ...checkout.data, checkout: {} } } : checkout }; } };
        await assert.rejects(purchaseSubscriptionPlan({ api, planId: 'plan-1', loadRazorpay: async () => {}, openRazorpay: async () => { throw new Error('Payment was cancelled.'); } }));
        assert.equal(calls.length, 1);
    }
});

test('reports unsuccessful verification instead of claiming activation', async () => {
    let count = 0;
    const api = { post: async () => ({ data: ++count === 1 ? checkout : { success: false, message: 'Verification failed' } }) };
    await assert.rejects(purchaseSubscriptionPlan({ api, planId: 'plan-1', loadRazorpay: async () => {}, openRazorpay: async () => ({ razorpay_payment_id: 'pay_123', razorpay_signature: 'signature' }) }), /Verification failed/);
});

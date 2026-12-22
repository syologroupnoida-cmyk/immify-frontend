import test from 'node:test';
import assert from 'node:assert/strict';
import { getServiceEligibility } from '../src/util/serviceEligibility.mjs';

const approved = () => ({ success: true, data: { kyc: { isApproved: true }, subscription: { hasActiveSubscription: true }, permissions: { canCreateService: true }, blockers: [] } });

test('allows service creation only when KYC, subscription and permission are approved', () => {
    assert.equal(getServiceEligibility(approved()).allowed, true);
    for (const [section, key] of [['kyc', 'isApproved'], ['subscription', 'hasActiveSubscription'], ['permissions', 'canCreateService']]) {
        const payload = approved();
        payload.data[section][key] = false;
        assert.equal(getServiceEligibility(payload).allowed, false);
    }
});

test('shows the API blocker and denies incomplete responses', () => {
    const payload = approved();
    payload.data.subscription.hasActiveSubscription = false;
    payload.data.blockers = [{ message: 'Purchase a subscription plan to create services.' }];
    assert.match(getServiceEligibility(payload).message, /Purchase a subscription plan/);
    assert.equal(getServiceEligibility({ success: true, data: {} }).allowed, false);
    assert.equal(getServiceEligibility({ ...approved(), success: false }).allowed, false);
});

test('routes unapproved KYC to the dashboard and a missing subscription to pricing', () => {
    const payload = approved();
    payload.data.subscription.hasActiveSubscription = false;
    assert.equal(getServiceEligibility(payload).redirectPath, '/agent/pricing');
    payload.data.kyc.isApproved = false;
    assert.equal(getServiceEligibility(payload).redirectPath, '/dashboard/agent');
    assert.equal(getServiceEligibility({ success: true, data: {} }).redirectPath, null);
    const permissionOnly = approved();
    permissionOnly.data.permissions.canCreateService = false;
    assert.equal(getServiceEligibility(permissionOnly).redirectPath, null);
});

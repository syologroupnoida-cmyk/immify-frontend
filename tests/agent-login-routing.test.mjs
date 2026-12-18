import test from 'node:test';
import assert from 'node:assert/strict';
import { getPostLoginPath, isKycComplete } from '../src/util/authRouting.js';

test('submitted agent applications awaiting approval can reach the dashboard without being marked approved', () => {
  const user = { role: 'VENDOR', vendorType: 'CONSULTANCY', kycStatus: 'SUBMITTED', nextStep: 'AWAITING_APPROVAL' };
  const payload = { data: { user } };
  assert.equal(getPostLoginPath('agent', payload, user), '/dashboard/agent');
  assert.equal(isKycComplete(payload, user), false);
});

test('agents who still need to submit KYC are routed to KYC', () => {
  const user = { vendorType: 'CONSULTANCY', kycStatus: 'NOT_SUBMITTED', nextStep: 'COMPLETE_KYC' };
  assert.equal(getPostLoginPath('agent', { data: { user } }, user), '/kyc');
});

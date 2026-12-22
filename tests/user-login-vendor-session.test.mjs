import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getKycStatus, getNextStep, getUserLoginPath, getVendorType, isKycComplete, normalizeRole } from '../src/util/authRouting.js';

const source = await readFile(new URL('../src/auth/user/Login.jsx', import.meta.url), 'utf8');
const sessionCode = source.slice(source.indexOf('  const getFirstValue ='), source.indexOf('  const handleSubmit ='));

function login(user) {
  const cookies = {};
  const document = { set cookie(value) { const [pair] = value.split(';'); const split = pair.indexOf('='); cookies[pair.slice(0, split)] = decodeURIComponent(pair.slice(split + 1)); } };
  const window = { localStorage: { setItem() {} }, dispatchEvent() {} };
  const persist = new Function('window', 'document', 'Event', 'normalizeRole', 'getVendorType', 'getKycStatus', 'getNextStep', 'isKycComplete', `${sessionCode}; return persistAuthSession;`)(window, document, class {}, normalizeRole, getVendorType, getKycStatus, getNextStep, isKycComplete);
  const payload = { data: { user } };
  const session = persist(payload);
  return { cookies, path: getUserLoginPath(session.role, payload, session.user) };
}

test('user login records an approved consultancy agent session for the dashboard', () => {
  const { cookies, path } = login({ role: 'VENDOR', vendorType: 'CONSULTANCY', kycStatus: 'APPROVED' });
  assert.equal(path, '/dashboard/agent');
  assert.equal(cookies.tripz_role, 'agent');
  assert.equal(cookies.tripz_kyc, 'true');
  assert.equal(cookies.tripz_vendor_type, 'CONSULTANCY');
});

test('user login retains KYC routing for incomplete agents and clears stale vendor type for customers', () => {
  const agent = login({ role: 'AGENT', vendorType: 'CONSULTANCY', kycStatus: 'NOT_SUBMITTED' });
  assert.equal(agent.path, '/kyc');
  assert.equal(agent.cookies.tripz_kyc, 'false');
  const customer = login({ role: 'CLIENT' });
  assert.equal(customer.path, '/');
  assert.equal(customer.cookies.tripz_vendor_type, '');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/proxy.js', import.meta.url), 'utf8');
const stubbed = source.replace("import { NextResponse } from 'next/server';", "const NextResponse = { next: () => ({ next: true }), redirect: (url) => ({ location: url.pathname }) };");
const { proxy } = await import(`data:text/javascript;base64,${Buffer.from(stubbed).toString('base64')}`);

function request(path, values = {}) {
  const url = new URL(path, 'https://example.test');
  url.clone = () => new URL(url.href);
  return { nextUrl: url, cookies: { get: (name) => values[name] === undefined ? undefined : { value: values[name] } } };
}

for (const role of ['agent', 'partner']) {
  test(`${role} may open KYC editing and is redirected from ordinary KYC`, () => {
    const cookies = { tripz_auth: 'true', tripz_role: role, tripz_kyc: 'true' };
    assert.deepEqual(proxy(request('/kyc?edit=1', cookies)), { next: true });
    assert.equal(proxy(request('/kyc', cookies)).location, `/dashboard/${role}`);
  });

  for (const step of ['services', 'company-details', 'documents', 'additional-details', 'review']) {
    test(`${role} can refresh the ${step} KYC step`, () => {
      const cookies = { tripz_auth: 'true', tripz_role: role, tripz_kyc: 'true' };
      assert.deepEqual(proxy(request(`/kyc?step=${step}`, cookies)), { next: true });
      assert.deepEqual(proxy(request(`/kyc?edit=1&step=${step}`, cookies)), { next: true });
    });
  }
}

test('an unauthenticated visitor cannot open KYC editing', () => {
  assert.equal(proxy(request('/kyc?edit=1', { tripz_role: 'agent' })).location, '/agent/login');
});

test('an agent awaiting approval can return to the dashboard', () => {
  const cookies = { tripz_auth: 'true', tripz_role: 'agent', tripz_kyc: 'false', tripz_kyc_status: 'SUBMITTED', tripz_next_step: 'AWAITING_APPROVAL' };
  assert.deepEqual(proxy(request('/dashboard/agent', cookies)), { next: true });
});

test('contact enquiries are restricted to signed-in superadmins', () => {
  assert.deepEqual(proxy(request('/admin/contact-enquiries', { tripz_auth: 'true', tripz_role: 'superadmin' })), { next: true });
  assert.equal(proxy(request('/admin/contact-enquiries', { tripz_auth: 'true', tripz_role: 'agent', tripz_kyc: 'true' })).location, '/dashboard/agent');
  assert.equal(proxy(request('/admin/contact-enquiries', { tripz_role: 'superadmin' })).location, '/admin/login');
});

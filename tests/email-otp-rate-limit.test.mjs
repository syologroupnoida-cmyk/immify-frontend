import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/components/common/EmailVerification.jsx', import.meta.url), 'utf8');
const sendCode = source.slice(source.indexOf('  const send = async () => {'), source.indexOf('  const verify = async () => {'));
const payload = { success: false, message: 'Too many registration OTP requests. Please try again later.', errors: { code: 'REGISTRATION_OTP_RATE_LIMITED', retryAfterSeconds: 2984 } };

for (const httpError of [false, true]) {
  test(`rate limit shows retry time for ${httpError ? 'HTTP error' : 'successful HTTP response with error body'}`, async () => {
    let options;
    const MainApi = { post: async () => { if (httpError) throw { response: { data: payload } }; return { data: payload }; } };
    const Swal = { fire: async (value) => { options = value; } };
    const makeSend = new Function('MainApi', 'Swal', 'getApiErrorMessage', 'setBusy', 'setError', 'setOpen', 'setOtp', 'email', 'mounted', `${sendCode}; return send;`);
    const send = makeSend(MainApi, Swal, (err) => err.response?.data?.message || err.message, () => {}, () => {}, () => {}, () => {}, 'test@example.com', { current: true });
    await send();
    assert.match(options.text, /Too many registration OTP requests/);
    assert.match(options.text, /Try again in 49m 44s/);
  });
}

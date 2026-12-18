import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../src/pages/api/mobile-otp-config.js';

function response() {
  return { headers: {}, setHeader(key, value) { this.headers[key] = value; }, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}

test('serves configured public widget values at runtime without caching', () => {
  const previousId = process.env.NEXT_PUBLIC_MSG91_WIDGET_ID;
  const previousToken = process.env.NEXT_PUBLIC_MSG91_TOKEN_AUTH;
  try {
    process.env.NEXT_PUBLIC_MSG91_WIDGET_ID = 'test-widget';
    process.env.NEXT_PUBLIC_MSG91_TOKEN_AUTH = 'test-token';
    const res = response();
    handler({ method: 'GET' }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, { widgetId: 'test-widget', tokenAuth: 'test-token' });
    assert.equal(res.headers['Cache-Control'], 'no-store');
  } finally {
    if (previousId === undefined) delete process.env.NEXT_PUBLIC_MSG91_WIDGET_ID; else process.env.NEXT_PUBLIC_MSG91_WIDGET_ID = previousId;
    if (previousToken === undefined) delete process.env.NEXT_PUBLIC_MSG91_TOKEN_AUTH; else process.env.NEXT_PUBLIC_MSG91_TOKEN_AUTH = previousToken;
  }
});

test('returns an error when settings are absent', () => {
  const previousId = process.env.NEXT_PUBLIC_MSG91_WIDGET_ID;
  try {
    delete process.env.NEXT_PUBLIC_MSG91_WIDGET_ID;
    const res = response();
    handler({ method: 'GET' }, res);
    assert.equal(res.statusCode, 503);
  } finally {
    if (previousId !== undefined) process.env.NEXT_PUBLIC_MSG91_WIDGET_ID = previousId;
  }
});

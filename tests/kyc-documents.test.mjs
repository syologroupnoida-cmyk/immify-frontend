import test from 'node:test';
import assert from 'node:assert/strict';
import { mapKycDocuments, resolveKycDetails } from '../src/util/kycDocuments.mjs';

test('maps document numbers, images and backend verification status', () => {
  const result = mapKycDocuments([
    { type: 'AADHAR', documentNumber: '121212121212', documentUrl: null, isVerified: false },
    { type: 'PAN', documentNumber: 'ABCDE1234F', documentUrl: 'https://example.test/pan.jpg', isVerified: false, thirdPartyVerified: true },
    { type: 'GSTIN', documentNumber: '29ABCDE1234F1Z5', documentUrl: 'https://example.test/gst.jpg', isVerified: true },
    { type: 'CIN', documentNumber: 'U12345MH2015PTC123456', documentUrl: null, isVerified: false },
  ]);
  assert.equal(result.aadharNumber, '121212121212');
  assert.equal(result.panNumber, 'ABCDE1234F');
  assert.equal(result.panImageUrl, 'https://example.test/pan.jpg');
  assert.equal(result.panVerified, false);
  assert.equal(result.gstVerified, true);
  assert.equal(result.cinNumber, 'U12345MH2015PTC123456');
});

test('finds document numbers beside nested KYC details in API envelopes', () => {
  const document = { type: 'AADHAR', documentNumber: '121212121212', documentUrl: null, isVerified: false };
  for (const response of [
    { data: { documents: [document], kyc: { companyName: 'Example' } } },
    { data: { data: { kyc: { documents: [document] } } } },
    { data: { vendorProfile: { documents: [document], kyc: { companyName: 'Example' } } } },
    { data: { result: { profile: { documents: [document] } }, kyc: { documents: [] } } },
  ]) {
    assert.equal(mapKycDocuments(resolveKycDetails(response).documents).aadharNumber, '121212121212');
  }
});

test('ignores unknown types and supports the Aadhaar spelling', () => {
  assert.deepEqual(mapKycDocuments([{ type: 'AADHAAR', documentNumber: '123456789012' }, { type: 'OTHER', documentNumber: '1' }]), {
    aadharNumber: '123456789012', aadharImage: null, aadharImageUrl: null, aadharVerified: false,
  });
});

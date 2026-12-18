const documentTypes = { AADHAR: 'aadhar', AADHAAR: 'aadhar', PAN: 'pan', GST: 'gst', GSTIN: 'gst', CIN: 'cin' };

export function resolveKycDetails(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return {};
  const layers = [];
  const queue = [payload];
  const seen = new Set();
  while (queue.length) {
    const value = queue.shift();
    if (!value || typeof value !== 'object' || Array.isArray(value) || seen.has(value)) continue;
    seen.add(value);
    layers.push(value);
    for (const key of ['data', 'vendorProfile', 'kyc']) {
      if (value[key] && typeof value[key] === 'object') queue.push(value[key]);
    }
  }
  const details = Object.assign({}, ...layers);
  const documentRecords = [];
  const pending = [payload];
  const visited = new Set();
  while (pending.length) {
    const value = pending.shift();
    if (!value || typeof value !== 'object' || visited.has(value)) continue;
    visited.add(value);
    if (Array.isArray(value)) {
      pending.push(...value);
      continue;
    }
    if (Array.isArray(value.documents)) documentRecords.push(...value.documents);
    for (const [key, child] of Object.entries(value)) {
      if (key !== 'documents' && child && typeof child === 'object') pending.push(child);
    }
  }
  return documentRecords.length ? { ...details, documents: documentRecords } : details;
}

export function mapKycDocuments(documents) {
  if (!Array.isArray(documents)) return {};
  return documents.reduce((result, document) => {
    const key = documentTypes[String(document?.type || '').trim().toUpperCase()];
    if (!key) return result;
    if (document.documentNumber != null) result[`${key}Number`] = String(document.documentNumber);
    result[`${key}Image`] = document.documentUrl || null;
    result[`${key}ImageUrl`] = document.documentUrl || null;
    result[`${key}Verified`] = document.isVerified === true;
    return result;
  }, {});
}

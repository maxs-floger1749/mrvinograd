(function (root) {
  'use strict';

  const FIELDS = ['brand', 'model', 'variant', 'storage', 'size', 'color', 'gtin', 'mpn'];

  function normalizeText(value) {
    if (value === null || value === undefined) return '';
    if (typeof value !== 'string' && typeof value !== 'number') {
      throw new TypeError('Product identity fields must be strings or numbers');
    }
    return String(value)
      .normalize('NFKC')
      .trim()
      .toLocaleLowerCase('en')
      .replace(/[\u2010-\u2015]/g, '-')
      .replace(/\s+/g, ' ');
  }

  function normalizeProductIdentity(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new TypeError('A product identity object is required');
    }
    const normalized = {};
    for (const field of FIELDS) normalized[field] = normalizeText(input[field]);
    if (!normalized.gtin && !normalized.mpn && !(normalized.brand && normalized.model)) {
      throw new TypeError('Provide GTIN, MPN, or both brand and model');
    }
    if (normalized.gtin && !/^[0-9]{8,14}$/.test(normalized.gtin)) {
      throw new TypeError('GTIN must contain 8 to 14 digits');
    }
    return Object.freeze({
      ...normalized,
      productKey: 'v1|' + FIELDS.map(field => field + '=' + encodeURIComponent(normalized[field])).join('|')
    });
  }

  function sameProductIdentity(left, right) {
    return normalizeProductIdentity(left).productKey === normalizeProductIdentity(right).productKey;
  }

  root.MrVinogradProductIdentity = Object.freeze({ normalizeProductIdentity, sameProductIdentity });
  if (typeof module !== 'undefined' && module.exports) module.exports = root.MrVinogradProductIdentity;
})(typeof window !== 'undefined' ? window : globalThis);

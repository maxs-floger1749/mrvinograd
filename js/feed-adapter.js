(function (root) {
  'use strict';
  const REQUIRED = ['sourceId', 'sourceUrl', 'fetchedAt', 'currency', 'price', 'shippingCost', 'inStock'];
  function isoDate(value) {
    if (typeof value !== 'string' || !Number.isFinite(Date.parse(value)) || !/^\d{4}-\d{2}-\d{2}T/.test(value)) {
      throw new TypeError('fetchedAt must be an ISO 8601 timestamp');
    }
    return new Date(value).toISOString();
  }
  function money(value, field) {
    if (value === null || value === undefined || value === '') return null;
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0) throw new TypeError(field + ' must be a non-negative number');
    return number;
  }
  function normalizeFeedOffer(raw, identity) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new TypeError('A feed offer object is required');
    for (const field of REQUIRED) if (raw[field] === undefined || raw[field] === null) throw new TypeError('Missing required feed field: ' + field);
    if (typeof raw.sourceId !== 'string' || !raw.sourceId.trim()) throw new TypeError('sourceId must be a non-empty string');
    let source;
    try { source = new URL(raw.sourceUrl); } catch (_) { throw new TypeError('sourceUrl must be an absolute HTTP(S) URL'); }
    if (!['http:', 'https:'].includes(source.protocol)) throw new TypeError('sourceUrl must use HTTP(S)');
    if (!/^[A-Z]{3}$/.test(raw.currency)) throw new TypeError('currency must be an ISO 4217 code');
    if (typeof raw.inStock !== 'boolean') throw new TypeError('inStock must be an explicit boolean');
    const product = root.MrVinogradProductIdentity.normalizeProductIdentity(identity);
    const price = money(raw.price, 'price'), shippingCost = money(raw.shippingCost, 'shippingCost');
    return Object.freeze({
      sourceId: raw.sourceId.trim(), sourceUrl: source.href, fetchedAt: isoDate(raw.fetchedAt),
      currency: raw.currency, price, shippingCost, totalCost: price + shippingCost,
      inStock: raw.inStock, productKey: product.productKey,
      sellerId: typeof raw.sellerId === 'string' ? raw.sellerId : null,
      sellerRating: money(raw.sellerRating, 'sellerRating'),
      productQualityScore: money(raw.productQualityScore, 'productQualityScore'),
      warranty: typeof raw.warranty === 'string' ? raw.warranty : null,
      returnsPolicy: typeof raw.returnsPolicy === 'string' ? raw.returnsPolicy : null,
      offerUrl: typeof raw.offerUrl === 'string' ? raw.offerUrl : null,
      sourceTermsReviewed: raw.sourceTermsReviewed === true
    });
  }
  root.MrVinogradFeedAdapter = Object.freeze({ normalizeFeedOffer });
  if (typeof module !== 'undefined' && module.exports) module.exports = root.MrVinogradFeedAdapter;
})(typeof window !== 'undefined' ? window : globalThis);

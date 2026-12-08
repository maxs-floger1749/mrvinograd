(function (root) {
  'use strict';
  const REQUIRED = ['sourceId', 'sourceUrl', 'fetchedAt', 'currency', 'price', 'shippingCost', 'inStock', 'sourceTermsReviewed', 'termsUrl', 'termsReviewedAt', 'deliveryCountry', 'deliveryPostalCode'];
  function isoDate(value) {
    const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
    if (!match) throw new TypeError('fetchedAt must be an ISO 8601 timestamp');
    const [year, month, day, hour, minute, second] = match.slice(1, 7).map(Number);
    const calendar = new Date(0);
    calendar.setUTCFullYear(year, month - 1, day);
    calendar.setUTCHours(hour, minute, second, 0);
    const offsetHour = match[10] ? Number(match[10]) : 0;
    const offsetMinute = match[11] ? Number(match[11]) : 0;
    if (calendar.getUTCFullYear() !== year || calendar.getUTCMonth() !== month - 1 || calendar.getUTCDate() !== day ||
        hour > 23 || minute > 59 || second > 59 || offsetHour > 23 || offsetMinute > 59) {
      throw new TypeError('fetchedAt must be a real calendar timestamp');
    }
    if (!Number.isFinite(Date.parse(value))) throw new TypeError('fetchedAt must be an ISO 8601 timestamp');
    return new Date(value).toISOString();
  }
  function money(value, field) {
    if (value === null || value === undefined || value === '') return null;
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0) throw new TypeError(field + ' must be a non-negative number');
    return number;
  }
  function httpUrl(value, field) {
    if (typeof value !== 'string' || !value.trim()) throw new TypeError(field + ' must be an absolute HTTP(S) URL');
    let parsed;
    try { parsed = new URL(value); } catch (_) { throw new TypeError(field + ' must be an absolute HTTP(S) URL'); }
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new TypeError(field + ' must be a credential-free HTTP(S) URL');
    parsed.hash = '';
    return parsed.href;
  }
  function normalizeFeedOffer(raw, identity) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new TypeError('A feed offer object is required');
    for (const field of REQUIRED) if (raw[field] === undefined || raw[field] === null) throw new TypeError('Missing required feed field: ' + field);
    if (typeof raw.sourceId !== 'string' || !raw.sourceId.trim()) throw new TypeError('sourceId must be a non-empty string');
    const sourceUrl = httpUrl(raw.sourceUrl, 'sourceUrl');
    const termsUrl = httpUrl(raw.termsUrl, 'termsUrl');
    const termsReviewedAt = isoDate(raw.termsReviewedAt);
    if (typeof raw.deliveryCountry !== 'string' || !/^[A-Z]{2}$/.test(raw.deliveryCountry)) throw new TypeError('deliveryCountry must be an ISO 3166-1 alpha-2 code');
    if (typeof raw.deliveryPostalCode !== 'string' || raw.deliveryPostalCode.trim().length < 2 || raw.deliveryPostalCode.trim().length > 16) throw new TypeError('deliveryPostalCode must contain 2 to 16 characters');
    const deliveryPostalCode = raw.deliveryPostalCode.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(raw.currency)) throw new TypeError('currency must be an ISO 4217 code');
    if (typeof raw.inStock !== 'boolean') throw new TypeError('inStock must be an explicit boolean');
    if (typeof raw.sourceTermsReviewed !== 'boolean') throw new TypeError('sourceTermsReviewed must be an explicit boolean');
    const product = root.MrVinogradProductIdentity.normalizeProductIdentity(identity);
    const price = money(raw.price, 'price'), shippingCost = money(raw.shippingCost, 'shippingCost');
    if (price === null) throw new TypeError('price must be a non-empty non-negative number');
    if (shippingCost === null) throw new TypeError('shippingCost must be a known non-negative number');
    const totalCost = price + shippingCost;
    if (!Number.isFinite(totalCost)) throw new TypeError('totalCost must be a finite number');
    const sellerRating = money(raw.sellerRating, 'sellerRating');
    const productQualityScore = money(raw.productQualityScore, 'productQualityScore');
    if (sellerRating !== null && sellerRating > 5) throw new TypeError('sellerRating must be between 0 and 5');
    if (productQualityScore !== null && productQualityScore > 100) throw new TypeError('productQualityScore must be between 0 and 100');
    return Object.freeze({
      sourceId: raw.sourceId.trim(), sourceUrl, fetchedAt: isoDate(raw.fetchedAt), termsUrl, termsReviewedAt,
      currency: raw.currency, price, shippingCost, totalCost, deliveryCountry: raw.deliveryCountry, deliveryPostalCode,
      inStock: raw.inStock, productKey: product.productKey,
      sellerId: typeof raw.sellerId === 'string' ? raw.sellerId : null,
      sellerRating, productQualityScore,
      warranty: typeof raw.warranty === 'string' ? raw.warranty : null,
      returnsPolicy: typeof raw.returnsPolicy === 'string' ? raw.returnsPolicy : null,
      offerUrl: raw.offerUrl ? httpUrl(raw.offerUrl, 'offerUrl') : null,
      sourceTermsReviewed: raw.sourceTermsReviewed
    });
  }
  function toComparableOffer(offer, options = {}) {
    if (!offer || typeof offer !== 'object') throw new TypeError('A normalized feed offer is required');
    if (offer.sourceTermsReviewed !== true) throw new Error('Source terms must be reviewed before ranking this offer');
    const now = options.now === undefined ? Date.now() : Number(options.now);
    const maxAgeMs = options.maxAgeMs === undefined ? 24 * 60 * 60 * 1000 : Number(options.maxAgeMs);
    const fetchedAtMs = Date.parse(offer.fetchedAt);
    if (!Number.isFinite(now) || !Number.isFinite(maxAgeMs) || maxAgeMs < 0) throw new TypeError('Freshness options must be finite non-negative timestamps/durations');
    if (!Number.isFinite(fetchedAtMs) || fetchedAtMs > now + 5 * 60 * 1000 || now - fetchedAtMs > maxAgeMs) {
      throw new Error('Offer is stale or has an invalid/future source timestamp and cannot be ranked');
    }
    return Object.freeze({
      productKey: offer.productKey, currency: offer.currency, price: offer.price,
      shippingCost: offer.shippingCost, inStock: offer.inStock, deliveryCountry: offer.deliveryCountry, deliveryPostalCode: offer.deliveryPostalCode,
      qualityScore: offer.productQualityScore, sellerRating: offer.sellerRating,
      updatedAt: offer.fetchedAt, sourceId: offer.sourceId, sourceUrl: offer.sourceUrl, termsUrl: offer.termsUrl, termsReviewedAt: offer.termsReviewedAt,
      offerUrl: offer.offerUrl, warranty: offer.warranty, returnsPolicy: offer.returnsPolicy
    });
  }
  root.MrVinogradFeedAdapter = Object.freeze({ normalizeFeedOffer, toComparableOffer });
  if (typeof module !== 'undefined' && module.exports) module.exports = root.MrVinogradFeedAdapter;
})(typeof window !== 'undefined' ? window : globalThis);

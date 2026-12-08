const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/product-identity.js');
const { normalizeFeedOffer, toComparableOffer } = require('../js/feed-adapter.js');
const { rankComparableOffers } = require('../js/offer-ranking.js');

const identity = { brand: 'Acme', model: 'Phone X', storage: '128 GB' };
const valid = {
  sourceId: 'shop-a', sourceUrl: 'https://shop.example/offers/1', fetchedAt: '2026-12-09T10:00:00Z',
  currency: 'EUR', price: '199.90', shippingCost: '4.99', inStock: true,
  sellerId: 'seller-7', sellerRating: 4.7, productQualityScore: 92,
  warranty: '24 months', returnsPolicy: '30 days', offerUrl: 'https://shop.example/offers/1',
  sourceTermsReviewed: true, termsUrl: 'https://shop.example/terms', termsReviewedAt: '2026-12-09T09:00:00Z',
  deliveryCountry: 'NL', deliveryPostalCode: '1012 JS'
};

test('normalizes feed provenance, full cost, and distinct seller/product scores', () => {
  const offer = normalizeFeedOffer(valid, identity);
  assert.ok(Math.abs(offer.totalCost - 204.89) < 1e-9);
  assert.equal(offer.currency, 'EUR');
  assert.equal(offer.sellerRating, 4.7);
  assert.equal(offer.productQualityScore, 92);
  assert.equal(offer.sourceTermsReviewed, true);
  assert.equal(offer.termsUrl, 'https://shop.example/terms');
  assert.equal(offer.termsReviewedAt, '2026-12-09T09:00:00.000Z');
  assert.equal(offer.deliveryCountry, 'NL');
  assert.equal(offer.deliveryPostalCode, '1012 JS');
  assert.equal(Object.isFrozen(offer), true);
});

test('requires explicit shipping, stock, source timestamp, and licensing review flag', () => {
  const missingShipping = { ...valid }; delete missingShipping.shippingCost;
  assert.throws(() => normalizeFeedOffer(missingShipping, identity), /shippingCost/);
  const unknownStock = { ...valid, inStock: null };
  assert.throws(() => normalizeFeedOffer(unknownStock, identity), /inStock/);
  assert.equal(normalizeFeedOffer({ ...valid, sourceTermsReviewed: false }, identity).sourceTermsReviewed, false);
});

test('rejects invalid URLs, currency, dates, and negative costs', () => {
  assert.throws(() => normalizeFeedOffer({ ...valid, fetchedAt: '2026-02-30T10:00:00Z' }, identity), /real calendar timestamp/);
  assert.throws(() => normalizeFeedOffer({ ...valid, fetchedAt: '2026-12-09T25:00:00Z' }, identity), /real calendar timestamp/);
  assert.throws(() => normalizeFeedOffer({ ...valid, fetchedAt: '2026-12-09T10:00:00+25:00' }, identity), /real calendar timestamp/);
  assert.throws(() => normalizeFeedOffer({ ...valid, sourceUrl: 'javascript:alert(1)' }, identity), /HTTP\(S\)/);
  assert.throws(() => normalizeFeedOffer({ ...valid, currency: 'EURO' }, identity), /ISO 4217/);
  assert.throws(() => normalizeFeedOffer({ ...valid, fetchedAt: 'yesterday' }, identity), /ISO 8601/);
  assert.throws(() => normalizeFeedOffer({ ...valid, price: -1 }, identity), /non-negative/);
});

test('blocks unreviewed sources from ranking and maps fields without conflating scores', () => {
  const normalized = normalizeFeedOffer(valid, identity);
  const comparable = toComparableOffer(normalized, { now: Date.parse(valid.fetchedAt) + 60 * 1000 });
  assert.equal(comparable.qualityScore, 92);
  assert.equal(comparable.sellerRating, 4.7);
  assert.equal(comparable.termsReviewedAt, normalized.termsReviewedAt);
  const result = rankComparableOffers([comparable], { productKey: normalized.productKey, currency: 'EUR', deliveryCountry: 'NL', deliveryPostalCode: '1012 JS' });
  assert.equal(result.ranked.length, 1);
  assert.equal(result.ranked[0].totalCost, normalized.totalCost);
  const unreviewed = normalizeFeedOffer({ ...valid, sourceTermsReviewed: false }, identity);
  assert.throws(() => toComparableOffer(unreviewed), /terms must be reviewed/);
});

test('rejects credentials in URLs and out-of-range trust and quality scores', () => {
  assert.throws(() => normalizeFeedOffer({ ...valid, sourceUrl: 'https://user:pass@shop.example/item' }, identity), /credential-free/);
  assert.throws(() => normalizeFeedOffer({ ...valid, offerUrl: 'javascript:alert(1)' }, identity), /HTTP\(S\)/);
  assert.throws(() => normalizeFeedOffer({ ...valid, sellerRating: 6 }, identity), /between 0 and 5/);
  assert.throws(() => normalizeFeedOffer({ ...valid, productQualityScore: 101 }, identity), /between 0 and 100/);
  const noReviewFlag = { ...valid }; delete noReviewFlag.sourceTermsReviewed;
  assert.throws(() => normalizeFeedOffer(noReviewFlag, identity), /sourceTermsReviewed/);
});

test('prevents stale and implausibly future offers from entering ranking', () => {
  const normalized = normalizeFeedOffer(valid, identity);
  const fetchedAt = Date.parse(valid.fetchedAt);
  assert.throws(() => toComparableOffer(normalized, { now: fetchedAt + 25 * 60 * 60 * 1000 }), /stale/);
  assert.throws(() => toComparableOffer(normalized, { now: fetchedAt - 10 * 60 * 1000 }), /stale or has an invalid\/future/);
  assert.throws(() => toComparableOffer(normalized, { now: fetchedAt, maxAgeMs: -1 }), /non-negative/);
  assert.doesNotThrow(() => toComparableOffer(normalized, { now: fetchedAt + 60 * 1000, maxAgeMs: 2 * 60 * 1000 }));
});

test('requires a URL and timestamp for the source terms review record', () => {
  const missingUrl = { ...valid }; delete missingUrl.termsUrl;
  const missingTimestamp = { ...valid }; delete missingTimestamp.termsReviewedAt;
  assert.throws(() => normalizeFeedOffer(missingUrl, identity), /termsUrl/);
  assert.throws(() => normalizeFeedOffer(missingTimestamp, identity), /termsReviewedAt/);
  assert.throws(() => normalizeFeedOffer({ ...valid, termsUrl: 'javascript:alert(1)' }, identity), /HTTP\(S\)/);
  assert.throws(() => normalizeFeedOffer({ ...valid, termsReviewedAt: 'last week' }, identity), /ISO 8601/);
});

test('requires a delivery country and postal code and preserves destination context', () => {
  const noCountry = { ...valid }; delete noCountry.deliveryCountry;
  const noPostal = { ...valid }; delete noPostal.deliveryPostalCode;
  assert.throws(() => normalizeFeedOffer(noCountry, identity), /deliveryCountry/);
  assert.throws(() => normalizeFeedOffer(noPostal, identity), /deliveryPostalCode/);
  assert.throws(() => normalizeFeedOffer({ ...valid, deliveryCountry: 'NLD' }, identity), /alpha-2/);
  assert.throws(() => normalizeFeedOffer({ ...valid, deliveryPostalCode: ' ' }, identity), /2 to 16/);
});


test('rejects empty price or shipping and non-finite combined totals', () => {
  assert.throws(() => normalizeFeedOffer({ ...valid, price: '' }, identity), /price must be a non-empty/);
  assert.throws(() => normalizeFeedOffer({ ...valid, shippingCost: '' }, identity), /shippingCost must be a known/);
  assert.throws(() => normalizeFeedOffer({ ...valid, price: Number.MAX_VALUE, shippingCost: Number.MAX_VALUE }, identity), /totalCost must be a finite/);
});

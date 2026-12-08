const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/product-identity.js');
const { normalizeFeedOffer } = require('../js/feed-adapter.js');

const identity = { brand: 'Acme', model: 'Phone X', storage: '128 GB' };
const valid = {
  sourceId: 'shop-a', sourceUrl: 'https://shop.example/offers/1', fetchedAt: '2026-12-09T10:00:00Z',
  currency: 'EUR', price: '199.90', shippingCost: '4.99', inStock: true,
  sellerId: 'seller-7', sellerRating: 4.7, productQualityScore: 92,
  warranty: '24 months', returnsPolicy: '30 days', offerUrl: 'https://shop.example/offers/1',
  sourceTermsReviewed: true
};

test('normalizes feed provenance, full cost, and distinct seller/product scores', () => {
  const offer = normalizeFeedOffer(valid, identity);
  assert.ok(Math.abs(offer.totalCost - 204.89) < 1e-9);
  assert.equal(offer.currency, 'EUR');
  assert.equal(offer.sellerRating, 4.7);
  assert.equal(offer.productQualityScore, 92);
  assert.equal(offer.sourceTermsReviewed, true);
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
  assert.throws(() => normalizeFeedOffer({ ...valid, sourceUrl: 'javascript:alert(1)' }, identity), /HTTP\(S\)/);
  assert.throws(() => normalizeFeedOffer({ ...valid, currency: 'EURO' }, identity), /ISO 4217/);
  assert.throws(() => normalizeFeedOffer({ ...valid, fetchedAt: 'yesterday' }, identity), /ISO 8601/);
  assert.throws(() => normalizeFeedOffer({ ...valid, price: -1 }, identity), /non-negative/);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { rankComparableOffers } = require('../js/offer-ranking.js');

const expected = { productKey: 'phone-model-256gb', currency: 'EUR' };

test('ranks only equivalent in-stock offers by full price including shipping', () => {
    const result = rankComparableOffers([
        { productKey: expected.productKey, currency: 'EUR', price: 500, shippingCost: 20, inStock: true, sellerRating: 4.8 },
        { productKey: expected.productKey, currency: 'EUR', price: 510, shippingCost: 0, inStock: true, sellerRating: 4.5 },
        { productKey: 'different-storage-128gb', currency: 'EUR', price: 400, shippingCost: 0, inStock: true },
        { productKey: expected.productKey, currency: 'USD', price: 420, shippingCost: 0, inStock: true },
        { productKey: expected.productKey, currency: 'EUR', price: 350, shippingCost: 0, inStock: false }
    ], expected);

    assert.deepEqual(result.ranked.map(item => item.totalCost), [510, 520]);
    assert.equal(result.ranked[0].rank, 1);
    assert.equal(result.excluded.length, 3);
    assert.ok(result.excluded.some(item => item.reason === 'different_product_or_variant'));
    assert.ok(result.excluded.some(item => item.reason === 'different_currency'));
    assert.ok(result.excluded.some(item => item.reason === 'not_confirmed_in_stock'));
});

test('does not assume unknown shipping is free', () => {
    const result = rankComparableOffers([
        { productKey: expected.productKey, currency: 'EUR', price: 100, shippingCost: null, inStock: true },
        { productKey: expected.productKey, currency: 'EUR', price: 120, shippingCost: 5, inStock: true }
    ], expected);
    assert.equal(result.ranked.length, 1);
    assert.equal(result.ranked[0].totalCost, 125);
    assert.equal(result.excluded[0].reason, 'unknown_or_invalid_total_cost');
});

test('uses quality and seller trust only as tie-breakers after equal total cost', () => {
    const result = rankComparableOffers([
        { productKey: expected.productKey, currency: 'EUR', price: 100, shippingCost: 0, inStock: true, qualityScore: 80, sellerRating: 4.9 },
        { productKey: expected.productKey, currency: 'EUR', price: 100, shippingCost: 0, inStock: true, qualityScore: 95, sellerRating: 4.2 },
        { productKey: expected.productKey, currency: 'EUR', price: 100, shippingCost: 0, inStock: true, qualityScore: 95, sellerRating: 4.8 }
    ], expected);
    assert.deepEqual(result.ranked.map(item => item.qualityScore), [95, 95, 80]);
    assert.deepEqual(result.ranked.slice(0, 2).map(item => item.sellerRating), [4.8, 4.2]);
});

test('rejects malformed comparison requests and unsafe numeric values', () => {
    assert.throws(() => rankComparableOffers({}, expected), TypeError);
    assert.throws(() => rankComparableOffers([], { productKey: '', currency: 'EUR' }), TypeError);
    assert.throws(() => rankComparableOffers([], { productKey: 'x', currency: 'EURO' }), TypeError);
    const result = rankComparableOffers([
        { productKey: expected.productKey, currency: 'EUR', price: Infinity, shippingCost: 0, inStock: true },
        { productKey: expected.productKey, currency: 'EUR', price: 100, shippingCost: 0, inStock: true, sellerRating: 99 }
    ], expected);
    assert.equal(result.ranked.length, 1);
    assert.equal(result.ranked[0].sellerRating, null);
    assert.equal(result.excluded[0].reason, 'unknown_or_invalid_total_cost');
});


test('keeps destination-specific offers separate when delivery context is provided', () => {
    const expectedDestination = { ...expected, deliveryCountry: 'NL', deliveryPostalCode: '1012 JS' };
    const result = rankComparableOffers([
        { productKey: expected.productKey, currency: 'EUR', price: 90, shippingCost: 0, inStock: true, deliveryCountry: 'NL', deliveryPostalCode: '1012 JS' },
        { productKey: expected.productKey, currency: 'EUR', price: 80, shippingCost: 0, inStock: true, deliveryCountry: 'BE', deliveryPostalCode: '1000' },
        { productKey: expected.productKey, currency: 'EUR', price: 70, shippingCost: 0, inStock: true }
    ], expectedDestination);
    assert.equal(result.ranked.length, 1);
    assert.equal(result.ranked[0].deliveryPostalCode, '1012 JS');
    assert.deepEqual(result.excluded.map(item => item.reason), ['different_delivery_destination', 'different_delivery_destination']);
});

test('refuses destination-scoped offers when the comparison has no destination', () => {
    const result = rankComparableOffers([
        { productKey: expected.productKey, currency: 'EUR', price: 10, shippingCost: 0, inStock: true, deliveryCountry: 'NL', deliveryPostalCode: '1012 JS' }
    ], expected);
    assert.equal(result.ranked.length, 0);
    assert.equal(result.excluded[0].reason, 'destination_context_required');
    assert.throws(() => rankComparableOffers([], { ...expected, deliveryCountry: 'NL' }), /supplied together/);
});


test('excludes a combined delivered price that overflows the numeric range', () => {
    const result = rankComparableOffers([
        { productKey: expected.productKey, currency: 'EUR', price: Number.MAX_VALUE, shippingCost: Number.MAX_VALUE, inStock: true }
    ], expected);
    assert.equal(result.ranked.length, 0);
    assert.equal(result.excluded[0].reason, 'unknown_or_invalid_total_cost');
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeProductIdentity, sameProductIdentity } = require('../js/product-identity.js');

test('normalizes equivalent spelling and whitespace without losing variant attributes', () => {
  const a = normalizeProductIdentity({brand:' ACME ', model:'Phone X', storage:'256 GB', color:'Black'});
  const b = normalizeProductIdentity({brand:'acme', model:'phone   x', storage:'256 gb', color:'BLACK'});
  assert.equal(a.productKey, b.productKey);
  assert.equal(sameProductIdentity(
    {brand:'ACME', model:'Phone X', storage:'256 GB', color:'Black'},
    {brand:'acme', model:'phone x', storage:'128 GB', color:'Black'}
  ), false);
});

test('uses GTIN or MPN when available and validates GTIN shape', () => {
  assert.equal(normalizeProductIdentity({gtin:'4006381333931'}).gtin, '4006381333931');
  assert.equal(normalizeProductIdentity({brand:'Acme', mpn:'AB-123'}).mpn, 'ab-123');
  assert.throws(() => normalizeProductIdentity({gtin:'12'}), /8 to 14 digits/);
});

test('requires a minimally identifying product reference and rejects unexpected field types', () => {
  assert.throws(() => normalizeProductIdentity({brand:'Acme'}), /GTIN, or brand/);
  assert.throws(() => normalizeProductIdentity({brand:'Acme',model:{name:'x'}}), /strings or numbers/);
  assert.throws(() => normalizeProductIdentity(null), /object is required/);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('demo product rating is not reused as seller trust or offer quality', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    assert.match(html, /sellerRating:\\s*null/);
    assert.match(html, /qualityScore:\\s*null/);
    assert.doesNotMatch(html, /sellerRating:\\s*product\\.rating/);
    assert.doesNotMatch(html, /qualityScore:\\s*product\\.rating/);
});

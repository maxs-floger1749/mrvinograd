(function (root) {
    'use strict';

    function finiteNonNegative(value) {
        if (value === null || value === undefined || value === '') return null;
        const number = Number(value);
        return Number.isFinite(number) && number >= 0 ? number : null;
    }

    function timestamp(value) {
        if (typeof value !== 'string' || !value) return null;
        const parsed = Date.parse(value);
        return Number.isFinite(parsed) ? parsed : null;
    }

    function rankComparableOffers(offers, expected) {
        if (!Array.isArray(offers)) throw new TypeError('offers must be an array');
        if (!expected || typeof expected.productKey !== 'string' || !expected.productKey.trim()) {
            throw new TypeError('A productKey is required to compare equivalent products');
        }
        if (typeof expected.currency !== 'string' || !/^[A-Z]{3}$/.test(expected.currency)) {
            throw new TypeError('A valid ISO currency code is required');
        }

        const hasExpectedDestination = expected.deliveryCountry !== undefined || expected.deliveryPostalCode !== undefined;
        if (hasExpectedDestination && (typeof expected.deliveryCountry !== 'string' || !/^[A-Z]{2}$/.test(expected.deliveryCountry) ||
            typeof expected.deliveryPostalCode !== 'string' || expected.deliveryPostalCode.trim().length < 2 || expected.deliveryPostalCode.trim().length > 16)) {
            throw new TypeError('A valid delivery country and postal code must be supplied together');
        }

        const ranked = [];
        const excluded = [];

        offers.forEach((offer, index) => {
            const reject = reason => excluded.push({ index, reason });
            if (!offer || typeof offer !== 'object' || Array.isArray(offer)) {
                reject('invalid_offer');
                return;
            }
            if (offer.productKey !== expected.productKey) {
                reject('different_product_or_variant');
                return;
            }
            const offerHasDestination = offer.deliveryCountry !== undefined || offer.deliveryPostalCode !== undefined;
            if (offerHasDestination && !hasExpectedDestination) {
                reject('destination_context_required');
                return;
            }
            if (hasExpectedDestination && (offer.deliveryCountry !== expected.deliveryCountry ||
                typeof offer.deliveryPostalCode !== 'string' || offer.deliveryPostalCode.trim().toUpperCase() !== expected.deliveryPostalCode.trim().toUpperCase())) {
                reject('different_delivery_destination');
                return;
            }
            if (offer.currency !== expected.currency) {
                reject('different_currency');
                return;
            }
            const price = finiteNonNegative(offer.price);
            const shipping = finiteNonNegative(offer.shippingCost);
            if (price === null || shipping === null || !Number.isFinite(price + shipping)) {
                reject('unknown_or_invalid_total_cost');
                return;
            }
            if (offer.inStock !== true) {
                reject('not_confirmed_in_stock');
                return;
            }

            const sellerRating = offer.sellerRating == null ? NaN : Number(offer.sellerRating);
            const qualityScore = offer.qualityScore == null ? NaN : Number(offer.qualityScore);
            ranked.push({
                ...offer,
                price,
                shippingCost: shipping,
                totalCost: price + shipping,
                sellerRating: Number.isFinite(sellerRating) && sellerRating >= 0 && sellerRating <= 5 ? sellerRating : null,
                qualityScore: Number.isFinite(qualityScore) && qualityScore >= 0 && qualityScore <= 100 ? qualityScore : null,
                updatedAtMs: timestamp(offer.updatedAt),
                sourceIndex: index
            });
        });

        ranked.sort((a, b) =>
            a.totalCost - b.totalCost ||
            (b.qualityScore ?? -1) - (a.qualityScore ?? -1) ||
            (b.sellerRating ?? -1) - (a.sellerRating ?? -1) ||
            (b.updatedAtMs ?? -1) - (a.updatedAtMs ?? -1)
        );

        return {
            ranked: ranked.map((offer, index) => ({
                ...offer,
                rank: index + 1,
                reason: index === 0
                    ? 'Минимальная подтверждённая полная стоимость для этой модели'
                    : 'Сравнимое предложение; итоговая стоимость выше или равна предыдущим'
            })),
            excluded
        };
    }

    root.MrVinogradRanking = Object.freeze({ rankComparableOffers });
    if (typeof module !== 'undefined' && module.exports) module.exports = root.MrVinogradRanking;
})(typeof window !== 'undefined' ? window : globalThis);

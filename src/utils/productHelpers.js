// utils/productHelpers.js

export const toggleBitmask = (current, value) =>
    (current & value) !== 0 ? current & ~value : current | value;

export const ensureNumber = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
};

export const extractPrices = (p = []) => {
    const prices = [];
    const base = p.find((price) => price.priceType === 'base');
    const promo = p.find((price) => price.priceType === 'promo');

    if (base && base.price !== '') {
        prices.push({
            priceType: "base",
            price: Number(base.price)
        });
    }

    if (promo && promo.price !== '') {
        prices.push({
            priceType: "promo",
            price: Number(promo.price),
            startAt: promo.startAt || null,
            endAt: promo.endAt || null
        });
    }

    return prices;
};

export const buildVariantsPayload = (variants = []) => {
    return variants.map(v => ({
        variantName: v.variantName?.trim(),
        sku: v.sku?.trim(),
        barcode: v.barcode?.trim(),
        status: v.status ?? 0,
        specs: v.specs ?? [],
        prices: extractPrices(v.prices),
        inventory: v.inventory ?? []
    }));
};  

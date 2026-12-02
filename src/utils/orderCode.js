export const buildOrderCode = (id) => `DH${String(id).padStart(4, '0')}`;

export function parseOrderCode(value) {
    if (!/^(?:DH|#)?\d+$/i.test(value)) return null;
    const id = Number(value.replace(/^(?:DH|#)/i, ''));
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

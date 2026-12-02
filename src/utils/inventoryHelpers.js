export const createIdempotencyKey = () => {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
    const bytes = new Uint8Array(16);
    if (window.crypto?.getRandomValues) window.crypto.getRandomValues(bytes);
    else bytes.forEach((_, index) => { bytes[index] = Math.floor(Math.random() * 256); });
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

export const idempotencyHeaders = (key) => ({ 'Idempotency-Key': key });

export const parseInventoryError = (error, items = [], fallback = 'Có lỗi xảy ra') => {
    const data = error.response?.data || {};
    if (error.response?.status === 403) return 'Không có quyền';
    if (data.code === 'INVENTORY_PENDING') return 'Thao tác kho đang được xử lý, vui lòng tải lại sau ít phút';
    if (data.code === 'INVENTORY_PLATFORM_ERROR') return 'Hệ thống kho đang lỗi, thử lại sau';
    const message = Array.isArray(data.message) ? data.message.join('. ') : data.message || fallback;
    if (data.code !== 'INSUFFICIENT_STOCK' || !Array.isArray(data.lines)) return message;
    return [message, ...data.lines.map((line) => {
        const item = items.find((row) => Number(row.variantId) === Number(line.variantId));
        const name = item?.variantName || `Biến thể #${line.variantId}`;
        return `${name} · Kho #${line.warehouseId}: yêu cầu ${line.requested}, khả dụng ${line.available}`;
    })].join('\n');
};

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

const errorLabels = {
    INVENTORY_PLATFORM_DISABLED: 'Nghiệp vụ này cần bật Inventory Platform.',
    INVENTORY_PENDING: 'Chứng từ đang được ghi sổ. Vui lòng chờ rồi thử lại cùng biểu mẫu.',
    INVENTORY_PLATFORM_ERROR: 'Hệ thống kho tạm thời gặp lỗi. Vui lòng thử lại.',
    STOCKTAKE_IN_PROGRESS: 'Kho đang kiểm kê và đã khóa xuất nhập. Vui lòng thử lại sau khi phiếu kiểm kê kết thúc.',
    BATCH_NOT_AVAILABLE: 'Lô không còn khả dụng. Hãy kiểm tra trạng thái lô hoặc chọn lô khác.',
    BATCH_EXPIRED: 'Lô đã hết hạn. Hãy chọn lô khác.',
    IDEMPOTENCY_KEY_REUSED: 'Yêu cầu này đã được dùng cho nội dung khác. Hãy kiểm tra chứng từ trước khi mở phiếu mới.',
};

export const parseInventoryError = (error, items = [], fallback = 'Có lỗi xảy ra', warehouses = []) => {
    const { status, data = {} } = error.response ?? {};
    if (status === 403) return 'Không có quyền thực hiện thao tác này.';
    if (errorLabels[data.code]) return errorLabels[data.code];
    if (status === 503) return 'Hệ thống kho tạm thời chưa sẵn sàng. Vui lòng thử lại.';
    const message = Array.isArray(data.message) ? data.message.join('. ')
        : data.message || (data.code?.startsWith('STOCKTAKE_') ? 'Phiếu kiểm kê không ở trạng thái phù hợp. Hãy tải lại phiếu.' : fallback);
    const lines = data.details?.lines ?? data.lines;
    if (data.code !== 'INSUFFICIENT_STOCK' || !Array.isArray(lines)) return message;
    return [message, ...lines.map((line) => {
        const item = items.find((row) => Number(row.variantId) === Number(line.variantId));
        const warehouse = warehouses.find((row) => Number(row.warehouseId) === Number(line.warehouseId));
        return `${item?.variantName || (line.variantId == null ? 'Biến thể chưa xác định' : `Biến thể #${line.variantId}`)} · ${warehouse?.warehouseName || (line.warehouseId == null ? 'Kho chưa xác định' : `Kho #${line.warehouseId}`)}: Thiếu ${Math.max(0, Number(line.requested) - Number(line.available))} (còn ${line.available}, yêu cầu ${line.requested})`;
    })].join('\n');
};

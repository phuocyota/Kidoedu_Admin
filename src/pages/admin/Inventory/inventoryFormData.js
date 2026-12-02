export const documentForms = {
    receipt: { label: 'Nhập kho', title: 'Tạo phiếu nhập kho' },
    issue: { label: 'Xuất kho', title: 'Tạo phiếu xuất kho' },
    transfer: { label: 'Chuyển kho', title: 'Tạo phiếu chuyển kho' },
    adjustment: { label: 'Điều chỉnh', title: 'Tạo phiếu điều chỉnh' },
};

export const issueTypes = { ISSUE: 'Xuất khác', DISPOSAL: 'Huỷ / hỏng', SUPPLIER_RETURN: 'Trả nhà cung cấp' };
export const adjustmentReasons = { DAMAGED: 'Hư hỏng', LOST: 'Thất thoát', FOUND: 'Tìm thấy hàng', CORRECTION: 'Sửa sai lệch', OTHER: 'Khác' };
export const stocktakeStatuses = { DRAFT: 'Nháp', COUNTING: 'Đang đếm', SUBMITTED: 'Đã gửi', COMPLETED: 'Đã hoàn tất', CANCELLED: 'Đã huỷ' };
export const documentTypes = {
    RECEIPT: 'Nhập kho', OPENING: 'Tồn đầu kỳ', CUSTOMER_RETURN: 'Khách trả hàng', PRODUCTION_RECEIPT: 'Nhập sản xuất',
    ...issueTypes, SALES_ISSUE: 'Xuất bán', PRODUCTION_CONSUMPTION: 'Xuất sản xuất', RESERVATION_ISSUE: 'Xuất bán (giữ hàng)',
    TRANSFER: 'Chuyển kho', ADJUSTMENT: 'Điều chỉnh',
    STOCKTAKE_ADJUSTMENT: 'Điều chỉnh kiểm kho', REVERSAL: 'Đảo chứng từ',
};

const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
export const formatDateTime = (value) => value && Number.isFinite(Date.parse(value)) ? dateTime.format(new Date(value)) : '—';
export const formatCalendarDate = (value) => value?.slice(0, 10).split('-').reverse().join('/') || '—';
export const formatQty = (value) => value == null ? '—' : Number(value).toLocaleString('vi-VN');
export const formatCost = (value) => value == null ? '—' : `${formatQty(value)} ₫`;

import { useEffect, useState } from 'react';
import { onRealtime, ORDER_EVENTS } from '../services/realtime';

const STATUS = { Pending: 'Chờ xác nhận', Confirmed: 'Đã xác nhận', Shipping: 'Đang giao', Completed: 'Hoàn tất', Cancelled: 'Đã huỷ' };
const money = (value) => `${Number(value || 0).toLocaleString('vi-VN')} ₫`;

export function describeOrderEvent(event, data) {
    if (event === 'order.created') return `🛒 Đơn mới ${data.code} · ${money(data.totalAmount)}`;
    if (event === 'order.paid') return `💰 ${data.code} đã thanh toán (${(data.paymentMethod || '').toUpperCase()}) · ${money(data.totalAmount)}`;
    return `📦 ${data.code}: ${STATUS[data.status] ?? data.status}`;
}

/**
 * Nghe sự kiện đơn hàng realtime: trả thông báo mới nhất để hiện snackbar,
 * và phát window event 'realtime:order' ({ event, data }) để các trang (VD: Quản lý đơn) tự tải lại.
 */
export function useOrderRealtime() {
    const [notice, setNotice] = useState(null);
    useEffect(() => {
        const offs = ORDER_EVENTS.map((event) => onRealtime(event, (data) => {
            setNotice({ key: `${event}:${data.orderId}:${data.at}`, event, data, message: describeOrderEvent(event, data) });
            window.dispatchEvent(new CustomEvent('realtime:order', { detail: { event, data } }));
        }));
        return () => offs.forEach((off) => off());
    }, []);
    return [notice, () => setNotice(null)];
}

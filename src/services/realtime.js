import { io } from 'socket.io-client';

/**
 * Kết nối service realtime-services (Socket.IO). URL: REACT_APP_REALTIME_URL, mặc định origin của REACT_APP_API_URL
 * (localhost → http://localhost:3041). Sự kiện: order.created, order.status_changed, order.paid.
 */
const realtimeUrl = () => {
    if (process.env.REACT_APP_REALTIME_URL) return process.env.REACT_APP_REALTIME_URL;
    try {
        const api = new URL(process.env.REACT_APP_API_URL);
        return ['localhost', '127.0.0.1'].includes(api.hostname) ? `${api.protocol}//${api.hostname}:3041` : api.origin;
    } catch {
        return window.location.origin;
    }
};

let socket = null;
let socketToken = null;

/** Socket dùng chung (một kết nối / tab); null nếu chưa đăng nhập. */
export function getRealtimeSocket() {
    const token = localStorage.getItem('access_token');
    if (!token) {
        socket?.disconnect();
        socket = null;
        socketToken = null;
        return null;
    }
    if (socket && socketToken === token) return socket;
    socket?.disconnect();
    socketToken = token;
    socket = io(realtimeUrl(), {
        path: '/realtime/socket.io',
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnectionDelayMax: 30000,
    });
    socket.on('connect_error', (error) => {
        if (error?.message === 'unauthorized') socket?.disconnect();
    });
    return socket;
}

/** Đăng ký nghe một sự kiện; trả hàm huỷ. */
export function onRealtime(event, handler) {
    const current = getRealtimeSocket();
    if (!current) return () => {};
    current.on(event, handler);
    return () => current.off(event, handler);
}

export const ORDER_EVENTS = ['order.created', 'order.status_changed', 'order.paid'];

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { EmptyState, PageHeader, Pagination, RequestState, SearchField, StatusBadge, Toolbar } from '../../components/admin/AdminUI';
import OrderDetailModal from './Order/OrderDetailModal';
import api from '../../utils/axiosClient';
import { buildOrderCode, parseOrderCode } from '../../utils/orderCode';
import { getAuthInfo } from '../../utils/getAuthInfo';
import { hasPermission } from '../../utils/permission';

const LIMIT = 20;
const PAYMENT_METHOD_LABELS = { cod: 'COD', momo: 'MoMo', vnpay: 'VNPay', vietqr: 'VietQR' };
const PAYMENT_STATUS = {
    Pending: { label: 'Chờ thanh toán', tone: 'warning' },
    Paid: { label: 'Đã thanh toán', tone: 'positive' },
    PAID: { label: 'Đã thanh toán', tone: 'positive' },
    Failed: { label: 'Thất bại', tone: 'negative' },
    Expired: { label: 'Hết hạn', tone: 'neutral' },
};

const formatCurrency = (v) => `${new Intl.NumberFormat('vi-VN').format(Number(v) || 0)} đ`;
const formatDate = (v) => (v ? new Date(v).toLocaleString('vi-VN') : '—');
const fullAddress = (a) => [a?.street, a?.ward, a?.district, a?.city].filter(Boolean).join(', ') || '—';
const itemCount = (o) => (o.items || []).reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);

export default function Shipping() {
    const [orders, setOrders] = useState([]);
    const [meta, setMeta] = useState({ totalItems: 0, totalPages: 0 });
    const [page, setPage] = useState(1);
    const [q, setQ] = useState('');
    const [request, setRequest] = useState({ loading: true, error: '' });
    const [detail, setDetail] = useState(null);
    const [completing, setCompleting] = useState(null);
    const canUpdate = hasPermission(['order.update']);

    const load = useCallback(async (signal) => {
        setRequest({ loading: true, error: '' });
        try {
            const term = q.trim();
            const orderId = parseOrderCode(term);
            const params = { page, limit: LIMIT, status: 'Shipping', ...(term && { q: orderId ? String(orderId) : term }) };
            const { data } = await api.get('/orders', { params, signal });
            const totalPages = data?.meta?.totalPages || 0;
            if (page > Math.max(1, totalPages)) {
                setPage(Math.max(1, totalPages));
                return;
            }
            setOrders(data?.data || []);
            setMeta({ totalItems: data?.meta?.totalItems || 0, totalPages });
            setRequest({ loading: false, error: '' });
        } catch (err) {
            if (!signal?.aborted) setRequest({ loading: false, error: 'Không tải được danh sách đơn đang giao.' });
        }
    }, [page, q]);

    useEffect(() => {
        const controller = new AbortController();
        const timer = setTimeout(() => load(controller.signal), 300);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [load]);

    const markDelivered = async (order) => {
        if (!window.confirm(`Xác nhận đơn ${buildOrderCode(order.orderId)} đã giao thành công?`)) return;
        setCompleting(order.orderId);
        try {
            await api.patch(`/orders/${order.orderId}/status`, { status: 'Completed', adminId: getAuthInfo()?.sub });
            await load();
        } catch (err) {
            alert(err?.response?.data?.message || 'Không cập nhật được trạng thái đơn.');
        } finally {
            setCompleting(null);
        }
    };

    return (
        <>
            <PageHeader
                title="Vận chuyển"
                description={`Đơn hàng đang giao: ${meta.totalItems}`}
                actions={hasPermission(['order.read']) && <Link className="btn btn-outline-primary" to="/orders?status=Shipping">Mở trong Quản lý đơn</Link>}
            />
            <div className="card">
                <Toolbar>
                    <SearchField
                        label="Tìm đơn đang giao"
                        placeholder="Mã đơn (DH0012), tên, email khách"
                        value={q}
                        onChange={(e) => { setQ(e.target.value); setPage(1); }}
                    />
                </Toolbar>
                {request.loading || request.error ? (
                    <RequestState {...request} retry={() => load()} />
                ) : (
                    <div className="table-responsive">
                        <table className="table table-hover align-middle mb-0">
                            <thead>
                                <tr>
                                    <th scope="col">Mã đơn</th>
                                    <th scope="col">Người nhận</th>
                                    <th scope="col">Địa chỉ giao</th>
                                    <th scope="col" className="text-center">Số SP</th>
                                    <th scope="col">Thanh toán</th>
                                    <th scope="col" className="text-end">Tổng tiền</th>
                                    <th scope="col">Ngày đặt</th>
                                    {canUpdate && <th scope="col" className="text-end">Thao tác</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {orders.length === 0 && (
                                    <tr><td colSpan={canUpdate ? 8 : 7}><EmptyState>Không có đơn nào đang giao.</EmptyState></td></tr>
                                )}
                                {orders.map((o) => {
                                    const pay = PAYMENT_STATUS[o.paymentStatus];
                                    const isCod = o.paymentMethod === 'cod';
                                    const paid = o.paymentStatus === 'Paid' || o.paymentStatus === 'PAID';
                                    return (
                                        <tr key={o.orderId}>
                                            <td>
                                                <button type="button" className="btn btn-link p-0 fw-semibold text-decoration-none" onClick={() => setDetail(o)}>
                                                    {buildOrderCode(o.orderId)}
                                                </button>
                                            </td>
                                            <td>
                                                <div className="fw-semibold">{o.shippingAddress?.fullName || o.user?.username || 'Khách lẻ'}</div>
                                                {o.shippingAddress?.phoneNumber && (
                                                    <a className="small text-decoration-none" href={`tel:${o.shippingAddress.phoneNumber}`}>{o.shippingAddress.phoneNumber}</a>
                                                )}
                                            </td>
                                            <td style={{ maxWidth: 320 }}>{fullAddress(o.shippingAddress)}</td>
                                            <td className="text-center">{itemCount(o)}</td>
                                            <td>
                                                <div>{PAYMENT_METHOD_LABELS[o.paymentMethod] || o.paymentMethod || '—'}</div>
                                                <StatusBadge tone={pay?.tone || 'neutral'}>{pay?.label || o.paymentStatus || '—'}</StatusBadge>
                                            </td>
                                            <td className="text-end fw-semibold">
                                                {formatCurrency(o.totalAmount ?? o.subtotal)}
                                                {isCod && !paid && <div className="small text-danger">Thu hộ khi giao</div>}
                                            </td>
                                            <td>{formatDate(o.orderDate)}</td>
                                            {canUpdate && (
                                                <td className="text-end">
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-success"
                                                        disabled={completing === o.orderId}
                                                        onClick={() => markDelivered(o)}
                                                    >
                                                        <CheckCircle2 size={14} className="me-1" aria-hidden="true" />
                                                        {completing === o.orderId ? 'Đang lưu…' : 'Đã giao'}
                                                    </button>
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
                {!request.loading && !request.error && (
                    <Pagination
                        label="Phân trang đơn đang giao"
                        page={page}
                        pageCount={Math.max(1, meta.totalPages)}
                        total={meta.totalItems}
                        hasNext={page < meta.totalPages}
                        onPrevious={() => setPage((p) => p - 1)}
                        onNext={() => setPage((p) => p + 1)}
                    />
                )}
            </div>
            <OrderDetailModal show={!!detail} order={detail} onClose={() => setDetail(null)} />
        </>
    );
}

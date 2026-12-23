import { useCallback, useState } from 'react';
import { ArrowLeft, CalendarDays, Copy, ShoppingBag, Wallet } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { DataTable, PageHeader, RequestState, StatCard, StatusBadge } from '../../../components/admin/AdminUI';
import { customersApi } from '../../../services/customers';
import { AccountBadge, customerEyebrow, customerName, CustomerTypeBadge, formatAddress, formatCurrency, formatDate, formatNumber } from './CustomerFields';
import { useCustomerQuery } from './customerQuery';

const orderStatuses = {
    Pending: ['Chờ xác nhận', 'warning'], Confirmed: ['Đã xác nhận', 'info'], Shipping: ['Đang giao', 'info'],
    Completed: ['Hoàn tất', 'positive'], Cancelled: ['Đã hủy', 'negative'],
};
const paymentStatuses = {
    Pending: 'Chờ thanh toán', Paid: 'Đã thanh toán', Failed: 'Thanh toán thất bại', Cancelled: 'Đã hủy', Expired: 'Hết hạn',
};
const orderColumns = [
    { key: 'code', label: 'Mã đơn', className: 'fw-semibold text-nowrap' },
    { key: 'status', label: 'Trạng thái', render: (row) => {
        const [label, tone] = orderStatuses[row.status] ?? [row.status ?? '—', 'neutral'];
        return <StatusBadge tone={tone}>{label}</StatusBadge>;
    } },
    { key: 'paymentStatus', label: 'Thanh toán', render: (row) => paymentStatuses[row.paymentStatus] ?? row.paymentStatus ?? '—' },
    { key: 'totalAmount', label: 'Tổng tiền', className: 'text-end text-nowrap', render: (row) => formatCurrency(row.totalAmount) },
    { key: 'createdAt', label: 'Ngày đặt', render: (row) => formatDate(row.createdAt) },
];
const orderId = (order) => order.orderId;

function CustomerInfo({ customer }) {
    const [copyStatus, setCopyStatus] = useState('');

    async function copyInfo() {
        const defaultAddress = customer.addresses.find((address) => address.isDefault);
        const text = [customerName(customer), customer.phoneNumber, defaultAddress && formatAddress(defaultAddress)].filter(Boolean).join('\n');
        try {
            await navigator.clipboard.writeText(text);
            setCopyStatus('Đã sao chép thông tin khách hàng.');
        } catch {
            setCopyStatus('Không thể sao chép. Hãy kiểm tra quyền clipboard của trình duyệt.');
        }
    }

    return <section className="card mb-3">
        <div className="card-header d-flex flex-wrap align-items-center justify-content-between gap-2">
            <h2 className="h6 mb-0">Thông tin khách hàng</h2>
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={copyInfo}>
                <Copy size={16} /> Sao chép thông tin
            </button>
        </div>
        <div className="card-body">
            <dl className="admin-facts">
                <div><dt>Tên</dt><dd>{customerName(customer)}</dd></div>
                <div><dt>Email</dt><dd>{customer.email || '—'}</dd></div>
                <div><dt>SĐT</dt><dd>{customer.phoneNumber || '—'}</dd></div>
                <div><dt>Loại</dt><dd><CustomerTypeBadge type={customer.customerType} /></dd></div>
                <div><dt>Tài khoản</dt><dd><AccountBadge hasAccount={customer.hasAccount} />
                    {customer.username && <span className="ms-2 text-muted">{customer.username}</span>}</dd></div>
                {customer.customerType === 'business' && <>
                    <div><dt>Công ty</dt><dd>{customer.companyName || '—'}</dd></div>
                    <div><dt>Mã số thuế</dt><dd>{customer.taxId || '—'}</dd></div>
                </>}
                <div><dt>Ngày tạo</dt><dd>{formatDate(customer.createdAt)}</dd></div>
                {customer.hasAccount && <div><dt>Xác thực email</dt><dd><StatusBadge tone={customer.emailVerified ? 'positive' : 'neutral'}>
                    {customer.emailVerified ? 'Đã xác thực' : 'Chưa xác thực'}
                </StatusBadge></dd></div>}
            </dl>
            <div role="status" className={copyStatus ? 'small mt-2' : 'visually-hidden'}>{copyStatus}</div>
        </div>
    </section>;
}

export default function CustomerDetail() {
    const { id } = useParams();
    const { state } = useLocation();
    const load = useCallback((signal) => customersApi.detail(id, signal), [id]);
    const { data: customer, ...request } = useCustomerQuery(load, 'Không tải được thông tin khách hàng.', 'Không tìm thấy khách hàng.');

    return <section className="admin-page">
        <Link className="admin-back" to={{ pathname: '/customers', search: state?.listSearch }}>
            <ArrowLeft size={16} aria-hidden="true" /> Quay lại danh sách khách hàng
        </Link>
        <PageHeader title={customer ? customerName(customer) : 'Chi tiết khách hàng'} eyebrow={customerEyebrow} />
        {(request.loading || request.error) && <div className="card"><RequestState {...request} /></div>}
        {customer && <>
            <CustomerInfo key={customer.customerId} customer={customer} />
            <div className="admin-stat-grid mb-3">
                <StatCard icon={ShoppingBag} label="Số đơn" value={formatNumber(customer.orderCount)} />
                <StatCard icon={Wallet} tone="green" label="Tổng chi tiêu" value={formatCurrency(customer.totalSpent)} />
                <StatCard icon={CalendarDays} tone="highlight" label="Đơn gần nhất" value={formatDate(customer.lastOrderAt)} />
            </div>
            <section className="card mb-3">
                <h2 className="card-header h6 mb-0">Sổ địa chỉ giao hàng</h2>
                {customer.addresses.length ? <ul className="list-group list-group-flush">
                    {customer.addresses.map((address) => <li className="list-group-item" key={address.addressId}>
                        <div className="d-flex align-items-center flex-wrap gap-2">
                            <span className="small text-muted">Người nhận:</span>
                            <strong>{address.fullName}</strong>
                            {address.phoneNumber && <span className="text-muted">{address.phoneNumber}</span>}
                            {address.label && <StatusBadge tone="neutral">{address.label}</StatusBadge>}
                            {address.isDefault && <StatusBadge tone="info">Mặc định</StatusBadge>}
                        </div>
                        <div>{formatAddress(address) || '—'}</div>
                    </li>)}
                </ul> : <RequestState empty="Chưa có địa chỉ giao hàng." />}
            </section>
            <section className="card">
                <h2 className="card-header h6 mb-0">10 đơn gần nhất</h2>
                <DataTable columns={orderColumns} rows={customer.recentOrders} rowKey={orderId} empty="Khách hàng chưa có đơn hàng." />
            </section>
        </>}
    </section>;
}

import { StatusBadge } from '../../../components/admin/AdminUI';

export const customerEyebrow = 'BÁN HÀNG / KHÁCH HÀNG';
export const customerTypes = { individual: 'Cá nhân', business: 'Doanh nghiệp' };

const dateFormat = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });
const numberFormat = new Intl.NumberFormat('vi-VN');
const currencyFormat = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export const customerName = (customer) => customer.fullName || customer.companyName || customer.username || '—';
export const formatDate = (value) => value ? dateFormat.format(new Date(value)) : '—';
export const formatNumber = (value) => numberFormat.format(value);
export const formatCurrency = (value) => currencyFormat.format(value);
export const formatAddress = ({ street, ward, district, city }) => [street, ward, district, city].filter(Boolean).join(', ');

export const accountFilters = { true: 'Có tài khoản', false: 'Khách vãng lai' };

export function AccountBadge({ hasAccount }) {
    return <StatusBadge tone={hasAccount ? 'positive' : 'neutral'}>{hasAccount ? 'Có tài khoản' : 'Vãng lai'}</StatusBadge>;
}

export function CustomerTypeBadge({ type }) {
    return <StatusBadge tone={type === 'business' ? 'info' : 'neutral'}>{customerTypes[type] ?? '—'}</StatusBadge>;
}

import { useCallback } from 'react';
import { UsersRound } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataTable, PageHeader, Pagination, RequestState, SearchField, StatCard, Toolbar } from '../../../components/admin/AdminUI';
import { customersApi } from '../../../services/customers';
import { AccountBadge, accountFilters, customerEyebrow, customerName, customerTypes, CustomerTypeBadge, formatCurrency, formatDate, formatNumber } from './CustomerFields';
import { useCustomerQuery } from './customerQuery';

const pageSizes = [20, 50, 100];
const customerId = (customer) => customer.customerId;

const columns = [
    { key: 'name', label: 'Khách hàng', render: (row) => <>
        <strong className="text-nowrap">{customerName(row)}</strong>
        {row.email && <div className="small text-muted">{row.email}</div>}
    </> },
    { key: 'phoneNumber', label: 'SĐT', className: 'text-nowrap' },
    { key: 'customerType', label: 'Loại', className: 'text-nowrap', render: (row) => <CustomerTypeBadge type={row.customerType} /> },
    { key: 'hasAccount', label: 'Tài khoản', className: 'text-nowrap', render: (row) => <AccountBadge hasAccount={row.hasAccount} /> },
    { key: 'orderCount', label: 'Số đơn', render: (row) => formatNumber(row.orderCount) },
    { key: 'totalSpent', label: 'Tổng chi tiêu', className: 'text-end text-nowrap', render: (row) => formatCurrency(row.totalSpent) },
    { key: 'lastOrderAt', label: 'Đơn gần nhất', render: (row) => formatDate(row.lastOrderAt) },
    { key: 'createdAt', label: 'Ngày tạo', render: (row) => formatDate(row.createdAt) },
];

export default function CustomerList() {
    const [params, setParams] = useSearchParams();
    const keyword = params.get('keyword')?.trim() ?? '';
    const type = params.get('customerType');
    const customerType = Object.hasOwn(customerTypes, type) ? type : '';
    const account = params.get('hasAccount');
    const hasAccount = Object.hasOwn(accountFilters, account) ? account : '';
    const requestedPage = Number(params.get('page'));
    const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    const requestedLimit = Number(params.get('limit'));
    const limit = pageSizes.includes(requestedLimit) ? requestedLimit : pageSizes[0];

    const load = useCallback((signal) => customersApi.list({
        keyword: keyword || undefined, customerType: customerType || undefined, hasAccount: hasAccount || undefined, page, limit,
    }, signal), [keyword, customerType, hasAccount, page, limit]);
    const { data: response, ...request } = useCustomerQuery(load, 'Không tải được danh sách khách hàng.');
    const rows = response?.data ?? [];
    const meta = response?.meta;

    function updateParams(changes) {
        const next = new URLSearchParams(params);
        for (const [name, value] of Object.entries(changes)) {
            if (value) next.set(name, value);
            else next.delete(name);
        }
        setParams(next);
    }

    function search(event) {
        event.preventDefault();
        const value = new FormData(event.currentTarget).get('keyword').trim();
        updateParams({ keyword: value, page: null });
    }

    const tableColumns = [...columns, {
        key: 'detail', label: 'Thao tác', render: (row) => <Link className="btn btn-sm btn-outline-secondary"
            to={`/customers/${row.customerId}`} state={{ listSearch: params.toString() }} aria-label={`Xem ${customerName(row)}`}>
            Xem
        </Link>,
    }];

    return <section className="admin-page">
        <PageHeader title="Khách hàng" eyebrow={customerEyebrow} />
        {meta && <div className="admin-stat-grid mb-3">
            <StatCard icon={UsersRound} label={keyword || customerType || hasAccount ? 'Khách hàng khớp bộ lọc' : 'Tổng số khách hàng'}
                value={formatNumber(meta.totalItems)} />
        </div>}
        <div className="card">
            <form onSubmit={search}>
                <Toolbar>
                    <SearchField key={keyword} label="Tìm khách hàng" name="keyword" defaultValue={keyword} placeholder="Tìm theo tên, email hoặc SĐT" />
                    <button type="submit" className="btn btn-accent">Tìm</button>
                    <select className="form-select" aria-label="Loại khách hàng" value={customerType}
                        onChange={(event) => updateParams({ customerType: event.target.value, page: null })}>
                        <option value="">Tất cả loại</option>
                        {Object.entries(customerTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    <select className="form-select" aria-label="Tài khoản đăng nhập" value={hasAccount}
                        onChange={(event) => updateParams({ hasAccount: event.target.value, page: null })}>
                        <option value="">Tất cả tài khoản</option>
                        {Object.entries(accountFilters).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    <select className="form-select" aria-label="Số bản ghi mỗi trang" value={limit}
                        onChange={(event) => updateParams({ limit: Number(event.target.value), page: null })}>
                        {pageSizes.map((size) => <option key={size} value={size}>{size} / trang</option>)}
                    </select>
                </Toolbar>
            </form>
            <RequestState {...request} empty={meta && !rows.length && 'Không tìm thấy khách hàng.'} />
            {rows.length > 0 && <DataTable columns={tableColumns} rows={rows} rowKey={customerId} />}
            {meta && <Pagination label="Phân trang khách hàng" page={meta.page} pageCount={Math.max(1, meta.totalPages)}
                total={meta.totalItems} hasNext={meta.page < meta.totalPages}
                onPrevious={() => updateParams({ page: meta.page - 1 })} onNext={() => updateParams({ page: meta.page + 1 })} />}
        </div>
    </section>;
}

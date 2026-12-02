import { useState } from 'react';
import { businessDate, businessTimeZone, formatMoney, formatNumber, useDashboardData } from './Dashboard/dashboardData';
import CashFlowReport from './Finance/CashFlowReport';

const statusLabels = { Pending: 'Chờ xác nhận', Confirmed: 'Đã xác nhận', Shipping: 'Đang giao',
    Shipped: 'Đã giao', Completed: 'Hoàn tất', Cancelled: 'Đã hủy' };
const monthFormat = new Intl.DateTimeFormat('vi-VN', { month: 'long', timeZone: businessTimeZone });
const currentYear = Number(businessDate().slice(0, 4));

function Report({ title, path, labels, toRow, control }) {
    const { data, loading, error, retry } = useDashboardData(path);
    const rows = Array.isArray(data) ? data : [];
    return (
        <section className="card shadow-sm h-100" aria-busy={loading}>
            <div className="card-body">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                    <h2 className="h5 mb-0">{title}</h2>
                    {control}
                </div>
                {loading ? <p role="status" className="text-muted mb-0">Đang tải…</p> : error ? (
                    <p role="alert" className="text-danger mb-0">Không tải được báo cáo.{' '}
                        <button type="button" className="btn btn-link p-0" onClick={retry}>Thử lại</button></p>
                ) : rows.length === 0 ? <p className="text-muted mb-0">Chưa có dữ liệu.</p> : (
                    <div className="table-responsive">
                        <table className="table align-middle mb-0">
                            <thead><tr><th scope="col">{labels[0]}</th><th scope="col" className="text-end">{labels[1]}</th></tr></thead>
                            <tbody>{rows.map((row) => {
                                const [id, label, value] = toRow(row);
                                return <tr key={id}><td>{label}</td><td className="text-end text-nowrap">{value}</td></tr>;
                            })}</tbody>
                        </table>
                    </div>
                )}
            </div>
        </section>
    );
}

const VIEWS = [
    { key: 'cashflow', label: 'Thu chi' },
    { key: 'business', label: 'Kinh doanh' },
];

export default function ReportsAnalytics() {
    const [year, setYear] = useState(currentYear);
    const [view, setView] = useState('cashflow');
    return (
        <div className="container-fluid p-3 p-lg-4">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                <h1 className="h4 mb-0">Báo cáo</h1>
                <div className="btn-group" role="group" aria-label="Loại báo cáo">
                    {VIEWS.map((v) => (
                        <button key={v.key} type="button" aria-pressed={view === v.key}
                            className={`btn ${view === v.key ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setView(v.key)}>
                            {v.label}
                        </button>
                    ))}
                </div>
            </div>
            {view === 'cashflow' ? <CashFlowReport /> : <div className="row g-3">
                <div className="col-12 col-xl-6">
                    <Report title="Doanh thu theo tháng" path={`statistics/revenue-by-month?year=${year}`}
                        labels={['Tháng', 'Doanh thu']}
                        toRow={(row) => [row.month, monthFormat.format(new Date(row.month)), formatMoney(row.revenue)]}
                        control={<select aria-label="Năm báo cáo" className="form-select w-auto" value={year}
                            onChange={(event) => setYear(Number(event.target.value))}>
                            {Array.from({ length: 5 }, (_, offset) => currentYear - offset).map((y) => <option key={y}>{y}</option>)}
                        </select>} />
                </div>
                <div className="col-12 col-xl-6">
                    <Report title="Đơn hàng theo trạng thái" path="statistics/order-status" labels={['Trạng thái', 'Số đơn']}
                        toRow={(row) => [row.status, statusLabels[row.status] || row.status, formatNumber(row.total)]} />
                </div>
                <div className="col-12 col-xl-6">
                    <Report title="Sản phẩm được đặt nhiều" path="statistics/top-products" labels={['Sản phẩm', 'Số lượng đặt']}
                        toRow={(row) => [row.product_id, row.product_name, formatNumber(row.total_sold)]} />
                </div>
                <div className="col-12 col-xl-6">
                    <Report title="Khách hàng chi tiêu nhiều" path="statistics/top-customers" labels={['Khách hàng', 'Tổng chi']}
                        toRow={(row) => [row.user_id, row.username, formatMoney(row.total_spent)]} />
                </div>
            </div>}
        </div>
    );
}

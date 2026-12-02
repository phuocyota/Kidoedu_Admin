import { Link } from 'react-router-dom';
import { hasPermission } from '../../../utils/permission';
import { PriceChart, ProfitChart, RevenueChart, VisitorsChart } from './DashboardCharts';
import { businessTimeZone, formatMoney, formatNumber, formatPercent, useDashboardData } from './dashboardData';
import './Dashboard.css';

function Metric({ icon, color, label, value, note }) {
    return (
        <article className={`kido-metric kido-metric--${color}`}>
            <div className="kido-metric-icon"><i className={`bi bi-${icon}`} aria-hidden="true" /></div>
            <h3>{label}</h3>
            <div className={`kido-metric-value${value === undefined ? ' kido-placeholder' : ''}`}>
                {value}
            </div>
            <p>{note}</p>
        </article>
    );
}

export default function Dashboard() {
    const { data: overview, error, loading, retry } = useDashboardData('orders/overview');
    const date = new Intl.DateTimeFormat('vi-VN', {
        dateStyle: 'long', timeZone: businessTimeZone,
    }).format(new Date());
    const canViewOrders = hasPermission(['order.read']);

    return (
        <div className="kido-dashboard">
            <div className="kido-dashboard-intro">
                <div>
                    <h1>Tổng quan kinh doanh</h1>
                    <p><i className="bi bi-calendar3" aria-hidden="true" /> {date}</p>
                </div>
                {canViewOrders && (
                    <Link to="/orders" className="kido-dashboard-cta">
                        <i className="bi bi-receipt" aria-hidden="true" /> Xem đơn hàng
                        <i className="bi bi-arrow-right" aria-hidden="true" />
                    </Link>
                )}
            </div>

            <section aria-labelledby="kido-metrics-title" aria-busy={loading} className="kido-dashboard-section">
                <div className="kido-section-heading">
                    <h2 id="kido-metrics-title">Chỉ số kinh doanh</h2>
                    <span>Toàn thời gian</span>
                </div>
                {error ? (
                    <div className="kido-dashboard-notice" role="alert">
                        <span>Không tải được các chỉ số kinh doanh.</span>
                        <button type="button" onClick={retry}>Thử lại</button>
                    </div>
                ) : (
                    <div className="kido-metrics-grid">
                        <Metric icon="wallet2" color="violet" label="Doanh thu"
                            value={overview && formatMoney(overview.totalRevenue)}
                            note={overview ? `Giảm giá: ${formatMoney(overview.totalDiscount)}` : 'Đơn đã hoàn tất'} />
                        <Metric icon="bag-check" color="blue" label="Đơn hàng"
                            value={overview && formatNumber(overview.totalOrders)}
                            note={overview ? `${formatNumber(overview.completedOrders)} đơn đã hoàn tất` : 'Tất cả trạng thái'} />
                        <Metric icon="check2-circle" color="green" label="Tỷ lệ hoàn tất"
                            value={overview && formatPercent(overview.successRate / 100)}
                            note="Trên tổng số đơn hàng" />
                        <Metric icon="basket2" color="orange" label="Giá trị TB mỗi đơn"
                            value={overview && formatMoney(overview.totalOrders ? overview.totalRevenue / overview.totalOrders : 0)}
                            note="Doanh thu chia cho tổng số đơn" />
                    </div>
                )}
            </section>

            <section aria-label="Biểu đồ kinh doanh" className="kido-dashboard-charts">
                <div className="kido-charts-row kido-charts-primary">
                    <RevenueChart />
                    <VisitorsChart />
                </div>
                <div className="kido-charts-row">
                    <PriceChart />
                    <ProfitChart />
                </div>
            </section>
        </div>
    );
}

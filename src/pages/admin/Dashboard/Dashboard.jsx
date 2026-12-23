import { ArrowRight, CalendarDays, CircleCheck, ReceiptText, ShoppingBag, ShoppingBasket, Wallet } from 'lucide-react';
import { RequestState, StatCard } from '../../../components/admin/AdminUI';
import { Link } from 'react-router-dom';
import { hasPermission } from '../../../utils/permission';
import { PriceChart, ProfitChart, RevenueChart, VisitorsChart } from './DashboardCharts';
import { businessTimeZone, formatMoney, formatNumber, formatPercent, useDashboardData } from './dashboardData';
import './Dashboard.css';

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
                    <p><CalendarDays size={16} /> {date}</p>
                </div>
                {canViewOrders && (
                    <Link to="/orders" className="kido-dashboard-cta">
                        <ReceiptText size={17} /> Xem đơn hàng
                        <ArrowRight size={16} />
                    </Link>
                )}
            </div>

            <section aria-labelledby="kido-metrics-title" aria-busy={loading} className="kido-dashboard-section">
                <div className="kido-section-heading">
                    <h2 id="kido-metrics-title">Chỉ số kinh doanh</h2>
                    <span>Toàn thời gian</span>
                </div>
                {error || loading ? (
                    <div className="card"><RequestState loading={loading} error={error && 'Không tải được các chỉ số kinh doanh.'} retry={retry} /></div>
                ) : (
                    <div className="admin-stat-grid">
                        <StatCard icon={Wallet} tone="highlight" accent label="Doanh thu"
                            value={overview && formatMoney(overview.totalRevenue)}
                            note={overview ? `Giảm giá: ${formatMoney(overview.totalDiscount)}` : 'Đơn đã hoàn tất'} />
                        <StatCard icon={ShoppingBag} tone="blue" accent label="Đơn hàng"
                            value={overview && formatNumber(overview.totalOrders)}
                            note={overview ? `${formatNumber(overview.completedOrders)} đơn đã hoàn tất` : 'Tất cả trạng thái'} />
                        <StatCard icon={CircleCheck} tone="green" accent label="Tỷ lệ hoàn tất"
                            value={overview && formatPercent(overview.successRate / 100)} note="Trên tổng số đơn hàng" />
                        <StatCard icon={ShoppingBasket} tone="orange" accent label="Giá trị TB mỗi đơn"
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

import { brandColor } from '../../../layouts/admin/brandColors';
import { useState } from 'react';
import Chart from 'react-apexcharts';
import { businessDate, formatMoney, formatNumber, formatPercent, shortDate, useDashboardData } from './dashboardData';

const primary = brandColor('primary');
const accent = brandColor('accent');
const chartOptions = {
    chart: { foreColor: brandColor('muted'), toolbar: { show: false }, zoom: { enabled: false }, animations: { enabled: false }, fontFamily: 'inherit' },
    dataLabels: { enabled: false },
    stroke: { curve: 'smooth', width: 3 },
    grid: { borderColor: brandColor('line'), strokeDashArray: 4 },
    legend: { position: 'bottom', horizontalAlign: 'left' },
};

const compactMoney = new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 });
const moneyAxis = {
    yaxis: { labels: { formatter: (value) => `${compactMoney.format(value)} ₫` } },
    tooltip: { y: { formatter: formatMoney } },
};

function ChartPanel({ title, range, onRangeChange, request, summary, empty, children }) {
    return (
        <article className="kido-chart-panel" aria-busy={request.loading}>
            <div className="kido-chart-heading">
                <h3>{title}</h3>
                {onRangeChange && (
                    <select value={range} onChange={(event) => onRangeChange(event.target.value)}
                        aria-label={`Khoảng thời gian: ${title}`}>
                        <option value="7days">7 ngày qua</option>
                        <option value="30days">30 ngày qua</option>
                        <option value="month">Tháng này</option>
                        <option value="year">Năm nay</option>
                    </select>
                )}
            </div>
            {summary && !request.loading && !request.error && !empty && <div className="kido-chart-summary">{summary}</div>}
            {request.loading ? (
                <div className="kido-chart-message" role="status">Đang tải dữ liệu…</div>
            ) : request.error ? (
                <div className="kido-chart-message kido-dashboard-notice" role="alert">
                    <span>Không tải được biểu đồ.</span>
                    <button type="button" onClick={request.retry}>Thử lại</button>
                </div>
            ) : empty ? (
                <div className="kido-chart-message">Chưa có dữ liệu{range ? ' trong khoảng thời gian này' : ''}.</div>
            ) : children}
        </article>
    );
}

export function RevenueChart() {
    const [range, setRange] = useState('month');
    const request = useDashboardData('orders/revenue', range);
    const rows = Array.isArray(request.data) ? request.data : [];
    const revenue = rows.map((row) => Math.round(Number(row.revenue)));
    const options = {
        ...chartOptions,
        ...moneyAxis,
        colors: [primary],
        xaxis: { categories: rows.map((row) => shortDate(row.date)), tickAmount: 7 },
        markers: { size: rows.length === 1 ? 5 : 0 },
        fill: { type: 'gradient', gradient: { opacityFrom: 0.35, opacityTo: 0.05 } },
    };

    return (
        <ChartPanel title="Diễn biến doanh thu" range={range} onRangeChange={setRange} request={request}
            empty={!rows.length} summary={<strong>{formatMoney(revenue.reduce((sum, value) => sum + value, 0))}</strong>}>
            <Chart type="area" options={options} series={[{ name: 'Doanh thu', data: revenue }]} height={250} />
        </ChartPanel>
    );
}

export function VisitorsChart() {
    const request = useDashboardData('tracking/visitors');
    const { thisWeek = [], lastWeek = [] } = request.data ?? {};
    const offsets = [-6, -5, -4, -3, -2, -1, 0];
    const valuesFor = (rows, weekOffset) => {
        const counts = new Map(rows.map(({ date, count }) => [String(date).slice(0, 10), Number(count)]));
        return offsets.map((offset) => counts.get(businessDate(offset + weekOffset)) ?? 0);
    };
    const thisCounts = valuesFor(thisWeek, 0);
    const lastCounts = valuesFor(lastWeek, -7);
    const total = thisCounts.reduce((sum, value) => sum + value, 0);
    const previous = lastCounts.reduce((sum, value) => sum + value, 0);
    const growth = previous > 0 ? (total - previous) / previous : null;
    const options = {
        ...chartOptions,
        colors: [primary, accent],
        xaxis: { categories: offsets.map((offset) => shortDate(businessDate(offset))) },
        plotOptions: { bar: { borderRadius: 4, columnWidth: '65%' } },
        stroke: { width: 1, colors: [brandColor('sidebar'), brandColor('warning')] },
        fill: { opacity: 1 },
        tooltip: { x: { show: false } },
        yaxis: { min: 0, forceNiceScale: true, labels: { formatter: formatNumber } },
    };
    const summary = (
        <>
            <strong>{formatNumber(total)}</strong>
            {growth !== null && (
                <span className={`kido-growth${growth < 0 ? ' kido-growth--down' : ''}`}>
                    {growth > 0 ? '+' : ''}{formatPercent(growth)} so với 7 ngày trước đó
                </span>
            )}
        </>
    );

    return (
        <ChartPanel title="Lượt truy cập · 7 ngày" request={request}
            empty={!thisWeek.length && !lastWeek.length} summary={summary}>
            <Chart type="bar" options={options} height={250} series={[
                { name: '7 ngày qua', data: thisCounts },
                { name: '7 ngày trước đó', data: lastCounts },
            ]} />
        </ChartPanel>
    );
}

export function PriceChart() {
    const [range, setRange] = useState('month');
    const request = useDashboardData('orders/price-chart', range);
    const rows = request.data?.data ?? [];
    const options = {
        ...chartOptions,
        ...moneyAxis,
        colors: [primary, accent],
        fill: { opacity: 1 },
        markers: { strokeColors: brandColor('text'), size: rows.length <= 14 ? 4 : 0 },
        xaxis: { categories: rows.map((row) => shortDate(row.date)), tickAmount: 7 },
    };

    return (
        <ChartPanel title="Giá nhập và giá bán trung bình" range={range} onRangeChange={setRange}
            request={request} empty={!rows.length}>
            <Chart type="line" options={options} height={260} series={[
                { name: 'Giá bán', data: rows.map((row) => Math.round(Number(row.avgSellPrice))) },
                { name: 'Giá nhập', data: rows.map((row) => Math.round(Number(row.avgCostPrice))) },
            ]} />
        </ChartPanel>
    );
}

export function ProfitChart() {
    const request = useDashboardData('orders/profit-by-product');
    const rows = Array.isArray(request.data) ? request.data : [];
    const options = {
        ...chartOptions,
        ...moneyAxis,
        legend: { show: false },
        colors: [brandColor('success')],
        plotOptions: {
            bar: { borderRadius: 3, columnWidth: '55%', colors: { ranges: [{ from: -Infinity, to: -0.01, color: brandColor('danger') }] } },
        },
        xaxis: {
            categories: rows.map((row) => row.product),
            tickAmount: 5,
            labels: {
                rotate: -25,
                maxHeight: 55,
                formatter: (value = '') => value.length > 14 ? `${value.slice(0, 13)}…` : value,
            },
        },
        tooltip: {
            ...moneyAxis.tooltip,
            x: { formatter: (_value, { dataPointIndex }) => rows[dataPointIndex]?.product },
        },
    };

    return (
        <ChartPanel title="Lỗ / lãi theo sản phẩm" request={request} empty={!rows.length}
            summary={<span>Toàn thời gian · Đơn đã hoàn tất</span>}>
            <Chart type="bar" options={options} height={232}
                series={[{ name: 'Lãi / lỗ', data: rows.map((row) => Math.round(Number(row.profit))) }]} />
        </ChartPanel>
    );
}

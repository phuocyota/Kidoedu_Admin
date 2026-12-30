import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { Clock, MousePointerClick, ShieldX, Users } from 'lucide-react';
import Chart from 'react-apexcharts';
import api from '../../utils/axiosClient';
import { DataTable, EmptyState, Pagination, RequestState, StatCard } from '../../components/admin/AdminUI';
import { brandColor } from '../../layouts/admin/brandColors';
import { businessDate, businessTimeZone, formatNumber, shortDate } from './Dashboard/dashboardData';

const formatDateTime = new Intl.DateTimeFormat('vi-VN', {
    timeZone: businessTimeZone, dateStyle: 'short', timeStyle: 'short',
}).format;

function duration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds / 60) % 60;
    const rest = seconds % 60;
    return [
        hours && `${hours} giờ`,
        minutes && `${minutes} phút`,
        (rest || !seconds) && `${rest} giây`,
    ].filter(Boolean).join(' ');
}

function useReport(path, params) {
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState();
    const url = `/tracking/report/${path}?${new URLSearchParams(params)}`;
    const key = `${url}:${attempt}`;

    useEffect(() => {
        const controller = new AbortController();
        api.get(url, { signal: controller.signal, timeout: 12000 }).then(({ data }) => {
            if (!controller.signal.aborted) setResult({ key, data });
        }).catch(() => {
            if (!controller.signal.aborted) setResult({ key, error: 'Không tải được dữ liệu báo cáo.' });
        });
        return () => controller.abort();
    }, [url, key]);

    const loading = result?.key !== key;
    return {
        loading,
        data: loading ? undefined : result.data,
        error: !loading && result.error,
        retry: () => setAttempt((value) => value + 1),
    };
}

function DailyChart({ title, daily, series, colors, formatter }) {
    const options = {
        chart: {
            foreColor: brandColor('muted'), fontFamily: 'inherit', toolbar: { show: false },
            zoom: { enabled: false }, animations: { enabled: false },
        },
        colors,
        grid: { borderColor: brandColor('line'), strokeDashArray: 4 },
        stroke: { width: 3 },
        markers: { size: daily.length === 1 ? 5 : 0 },
        dataLabels: { enabled: false },
        xaxis: { categories: daily.map(({ date }) => shortDate(date)), tickAmount: 5 },
        yaxis: { min: 0, labels: { formatter: (value) => formatter(Math.round(value)) } },
        tooltip: { y: { formatter } },
    };
    return (
        <article className="col-12 col-xl-6">
            <div className="card p-3">
                <h3 className="h6">{title}</h3>
                <Chart type="line" height={260} options={options} series={series} />
            </div>
        </article>
    );
}

function Overview({ range }) {
    const { data, ...request } = useReport('overview', range);
    if (!data) return <RequestState {...request} />;
    const { totals, daily } = data;
    const { rejected } = totals;
    return (
        <>
            <div className="row g-3 mb-3 row-cols-1 row-cols-md-2 row-cols-xl-4">
                <div><StatCard icon={MousePointerClick} label="Lượt click hợp lệ" value={formatNumber(totals.clicks)} /></div>
                <div><StatCard icon={ShieldX} tone="orange" label="Click ảo đã loại" value={formatNumber(rejected.total)}
                    note={`Trùng lặp: ${formatNumber(rejected.duplicate)} · Quá nhanh: ${formatNumber(rejected.rate)} · Bot: ${formatNumber(rejected.bot)}`} /></div>
                <div><StatCard icon={Users} tone="green" label="Khách truy cập" value={formatNumber(totals.visitors)} /></div>
                <div><StatCard icon={Clock} tone="highlight" label="Thời gian ở lại TB mỗi lượt xem" value={duration(totals.avgSecondsPerVisit)} /></div>
            </div>
            <div className="row g-3 mb-3">
                <DailyChart title="Lượt click theo ngày" daily={daily} formatter={formatNumber}
                    colors={[brandColor('primary'), brandColor('warning')]}
                    series={[
                        { name: 'Click hợp lệ', data: daily.map((row) => row.clicks) },
                        { name: 'Click đã loại', data: daily.map((row) => row.rejected) },
                    ]} />
                <DailyChart title="Thời gian ở lại TB mỗi lượt xem theo ngày" daily={daily} formatter={duration}
                    colors={[brandColor('success')]}
                    series={[{ name: 'Thời gian TB', data: daily.map((row) => row.avgSecondsPerVisit) }]} />
            </div>
        </>
    );
}

function ReportTable({ title, path, params, columns, rowKey }) {
    const [page, setPage] = useState(1);
    const { data, ...request } = useReport(path, { ...params, page, limit: 20 });
    if (!data) return <RequestState {...request} />;
    if (!data.items.length) return <EmptyState>Chưa có dữ liệu trong khoảng ngày này.</EmptyState>;
    const pageCount = Math.ceil(data.total / data.limit);
    return (
        <>
            <DataTable columns={columns} rows={data.items} rowKey={rowKey} />
            <Pagination label={title} page={page} pageCount={pageCount} total={data.total}
                hasNext={page < pageCount} onPrevious={() => setPage(page - 1)} onNext={() => setPage(page + 1)} />
        </>
    );
}

const countColumn = (key, label) => ({ key, label, className: 'text-end', render: (row) => formatNumber(row[key]) });
const visits = countColumn('visits', 'Lượt xem');
const clicks = countColumn('clicks', 'Click hợp lệ');
const average = { key: 'avgSeconds', label: 'Thời gian TB', render: (row) => duration(row.avgSeconds) };
const active = { key: 'activeSeconds', label: 'Thời gian ở lại', render: (row) => duration(row.activeSeconds) };
const productColumns = [
    { key: 'productName', label: 'Sản phẩm', render: (row) => <strong className="text-break d-block" style={{ minWidth: 160 }}>{row.productName}</strong> },
    clicks, countColumn('visitors', 'Khách đã click'), countColumn('rejected', 'Click đã loại'), visits, average,
];
const pageColumns = [
    { key: 'path', label: 'Đường dẫn', render: (row) => <div className="text-break" style={{ minWidth: 160 }}>{row.path}</div> },
    visits, countColumn('visitors', 'Khách truy cập'), average,
];
const visitColumns = [
    { key: 'path', label: 'Trang đã xem', render: ({ path, productName }) => (
        <div className="text-break" style={{ minWidth: 160 }}>
            {productName && <strong className="d-block">{productName}</strong>}
            {path}
        </div>
    ) },
    { key: 'startedAt', label: 'Bắt đầu', render: (row) => formatDateTime(new Date(row.startedAt)) },
    active,
];

function visitorName({ visitorId, customerId, customerName }) {
    return customerId == null ? `Khách vãng lai · ${visitorId.slice(0, 6)}`
        : <Link to={`/customers/${customerId}`}>{customerName || `Khách hàng #${customerId}`}</Link>;
}

function ReportTables({ range }) {
    const [sort, setSort] = useState('clicks');
    const [type, setType] = useState('all');
    const [visitor, setVisitor] = useState(null);
    const visitorColumns = [
        { key: 'visitorId', label: 'Khách', className: 'text-nowrap', render: visitorName },
        { key: 'detail', label: 'Chi tiết', render: (row) => (
            <button type="button" className="btn btn-outline-secondary text-nowrap" onClick={() => setVisitor(row)}>Xem chi tiết</button>
        ) },
        visits, clicks, active,
        { key: 'lastSeenAt', label: 'Hoạt động cuối', render: (row) => formatDateTime(new Date(row.lastSeenAt)) },
    ];
    return (
        <>
            <section className="card mb-3">
                <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between p-3">
                    <h3 className="h5 mb-0">Sản phẩm</h3>
                    <select className="form-select w-auto" aria-label="Sắp xếp sản phẩm" value={sort} onChange={(e) => setSort(e.target.value)}>
                        <option value="clicks">Nhiều click nhất</option>
                        <option value="avgSeconds">Thời gian TB cao nhất</option>
                    </select>
                </div>
                <ReportTable key={sort} title="Sản phẩm" path="products" params={{ ...range, sort }}
                    columns={productColumns} rowKey={(row) => row.productId} />
            </section>
            <section className="card mb-3">
                <h3 className="h5 p-3 mb-0">Trang</h3>
                <ReportTable title="Trang" path="pages" params={range} columns={pageColumns} rowKey={(row) => row.path} />
            </section>
            <section className="card">
                <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between p-3">
                    <h3 className="h5 mb-0">Khách</h3>
                    <select className="form-select w-auto" aria-label="Loại khách" value={type} onChange={(e) => setType(e.target.value)}>
                        <option value="all">Tất cả</option>
                        <option value="customer">Đã đăng nhập</option>
                        <option value="guest">Vãng lai</option>
                    </select>
                </div>
                <ReportTable key={type} title="Khách" path="visitors" params={{ ...range, type }}
                    columns={visitorColumns} rowKey={(row) => row.visitorId} />
            </section>
            {visitor && <Dialog open fullWidth maxWidth="md" onClose={() => setVisitor(null)} aria-labelledby="visit-title">
                <DialogTitle id="visit-title">Lượt xem trang của {visitorName(visitor)}</DialogTitle>
                <DialogContent dividers className="p-0">
                    <ReportTable title="Lượt xem trang" path={`visitors/${visitor.visitorId}`} params={range}
                        columns={visitColumns} rowKey={(row) => row.visitId} />
                </DialogContent>
                <DialogActions>
                    <button type="button" className="btn btn-outline-secondary" onClick={() => setVisitor(null)}>Đóng</button>
                </DialogActions>
            </Dialog>}
        </>
    );
}

export default function BehaviorReport() {
    const today = businessDate();
    const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
    const [to, setTo] = useState(today);
    const range = { from, to };
    const days = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
    const error = !from || !to ? 'Vui lòng chọn đủ hai ngày.'
        : from > to ? 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.'
        : days > 366 ? 'Khoảng ngày tối đa là 366 ngày.' : '';

    return (
        <section aria-label="Hành vi khách">
            <div className="d-flex flex-wrap gap-2 mb-3">
                <label className="admin-field">Từ ngày
                    <input type="date" className="form-control" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
                </label>
                <label className="admin-field">Đến ngày
                    <input type="date" className="form-control" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
                </label>
            </div>
            {error ? <div role="alert" className="alert alert-warning">{error}</div> : (
                <>
                    <Overview range={range} />
                    <ReportTables key={`${from}:${to}`} range={range} />
                </>
            )}
        </section>
    );
}

import { brandColor } from '../../../layouts/admin/brandColors';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Chart from 'react-apexcharts';
import { AlertTriangle, ArrowRight, CircleCheck, Info } from 'lucide-react';
import { EmptyState } from '../../../components/admin/AdminUI';

const palette = ['primary', 'accent', 'success', 'danger', 'muted', 'warning'].map(brandColor);
const number = (value) => value === null || value === undefined ? '—'
    : Number(value).toLocaleString('vi-VN', { maximumFractionDigits: 2 });
const money = (value) => value === null || value === undefined ? '—'
    : `${Number(value).toLocaleString('vi-VN', { maximumFractionDigits: 0 })} ₫`;
const compactMoney = (value) => `${Number(value).toLocaleString('vi-VN', { notation: 'compact', maximumFractionDigits: 1 })} ₫`;
const date = (value) => value ? String(value).slice(0, 10).split('-').reverse().join('/') : '—';
const shortDate = (value) => String(value).slice(5, 10).split('-').reverse().join('/');
const baseChart = {
    chart: { foreColor: brandColor('muted'), toolbar: { show: false }, zoom: { enabled: false }, animations: { enabled: false }, fontFamily: 'inherit' },
    dataLabels: { enabled: false },
    grid: { borderColor: brandColor('line'), strokeDashArray: 4 },
    legend: { position: 'bottom', horizontalAlign: 'left' },
};

/** Mỗi ngày trong khoảng [from, to] một điểm, kể cả ngày không có biến động. */
function movementSeries(rows, from, to, unit) {
    const byDay = new Map(rows.filter((row) => row.unit === unit).map((row) => [row.day, row]));
    const days = [];
    const cursor = new Date(`${from}T00:00:00Z`);
    while (cursor.toISOString().slice(0, 10) <= to) {
        const day = cursor.toISOString().slice(0, 10);
        days.push({ day, incoming: Number(byDay.get(day)?.incoming || 0), outgoing: Number(byDay.get(day)?.outgoing || 0) });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return days;
}

function Panel({ title, description, action, children, className = '' }) {
    return <section className={`card warehouse-panel ${className}`}>
        <div className="warehouse-panel-heading">
            <div>
                <h2>{title}</h2>
                {description && <p>{description}</p>}
            </div>
            {action}
        </div>
        {children}
    </section>;
}

function UnitSelect({ label, units, value, onChange }) {
    if (units.length < 2) return null;
    return <select className="form-select form-select-sm w-auto" aria-label={label} value={value}
        title="Số lượng chỉ so sánh được trong cùng đơn vị" onChange={(event) => onChange(event.target.value)}>
        {units.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
    </select>;
}

export default function WarehouseOverviewDashboard({ data }) {
    const [unitChoice, setUnitChoice] = useState('');
    const [outgoingChoice, setOutgoingChoice] = useState('');
    const { summary } = data;
    const stockLink = data.warehouseId ? `/inventory?warehouseId=${data.warehouseId}` : '/inventory';

    const units = [...new Set(data.movementTrend.map((row) => row.unit))];
    const unit = units.includes(unitChoice) ? unitChoice : units[0] || '';
    const movement = movementSeries(data.movementTrend, data.from, data.to, unit);
    const outgoingUnits = [...new Set(data.topOutgoing.map((row) => row.unit))];
    const outgoingUnit = outgoingUnits.includes(outgoingChoice) ? outgoingChoice : outgoingUnits[0] || '';
    const outgoing = data.topOutgoing.filter((row) => row.unit === outgoingUnit).slice(0, 8);
    const quantities = data.quantityByUnit.map((row) => `${number(row.quantity)} ${row.unit}`);
    const totalQuantity = quantities.length === 1 ? quantities[0] : quantities.length ? `${quantities.length} nhóm đơn vị` : '0';
    const hasMinimum = Number(summary.configuredMinimumProducts) > 0;
    const values = data.valueHistory.map((row) => row.value === null ? null : Math.round(Number(row.value)));

    const stats = [
        ['Tổng mặt hàng', number(summary.totalProducts), 'Mặt hàng (option) có số dư được theo dõi trong kho.', stockLink],
        ['Tổng số lượng tồn', totalQuantity, quantities.join(' · ') || 'Chưa có tồn kho.', stockLink, null, quantities.length > 1],
        ['Giá trị tồn kho', money(summary.inventoryValue), 'Ước tính theo giá nhập gần nhất của từng mặt hàng; chưa tính hàng thiếu giá nhập.', stockLink],
        ['Hết hàng', number(summary.outOfStockRows), 'Dòng tồn (mặt hàng × kho) có số lượng bằng 0.', stockLink, 'danger'],
        ['Hàng dưới định mức', hasMinimum ? number(summary.lowStockProducts) : '—',
            hasMinimum ? 'Còn hàng nhưng dưới định mức tồn tối thiểu đã cấu hình.' : 'Chưa có định mức. Thiết lập ngưỡng tồn tối thiểu trong Sản phẩm.', stockLink, 'warning'],
        ['Phiếu chuyển đang vận chuyển', number(summary.inTransitTransfers), 'Phiếu chuyển kho đã xuất khỏi kho nguồn, chưa nhận ở kho đích.', '/inventory/transfers', 'warning'],
        ['Đơn chờ xác nhận', number(summary.pendingOrders), 'Đơn ở trạng thái Pending; kho chỉ xuất khi đơn được xác nhận. Tính trên toàn hệ thống.', '/orders'],
    ];
    const alerts = [
        [summary.outOfStockRows, 'dòng tồn đã hết hàng', stockLink, true],
        [summary.lowStockProducts, 'mặt hàng dưới định mức tồn', stockLink, false],
        [summary.inTransitTransfers, 'phiếu chuyển kho chưa nhận', '/inventory/transfers', false],
        [summary.pendingOrders, 'đơn hàng chờ xác nhận xuất kho', '/orders', false],
    ].filter(([count]) => Number(count) > 0);

    return <div className="warehouse-overview">
        <div className="warehouse-stat-grid">
            {stats.map(([label, value, hint, href, tone, showUnits]) => <Link key={label} to={href} title={hint} className="card warehouse-stat">
                <span className="warehouse-stat-label">{label}<Info size={13} aria-hidden="true" /></span>
                <strong className={tone && Number(String(value).replace(/\D/g, '')) > 0 ? `warehouse-tone-${tone}` : undefined}>{value}</strong>
                {showUnits && <small>{quantities.join(' · ')}</small>}
            </Link>)}
        </div>

        <div className="warehouse-grid">
            <Panel title="Biến động nhập xuất kho"
                description={`Tổng lượng nhập / xuất theo ngày · ${date(data.from)} – ${date(data.to)}. Gồm phiếu nhập, phiếu xuất, xuất theo đơn và chuyển kho.`}
                action={<UnitSelect label="Đơn vị biến động" units={units} value={unit} onChange={setUnitChoice} />}>
                {data.movementTrend.length ? <Chart type="bar" height={260} options={{
                    ...baseChart,
                    colors: palette.slice(0, 2),
                    stroke: { width: 1, colors: [brandColor('sidebar'), brandColor('warning')] },
                    fill: { opacity: 1 },
                    plotOptions: { bar: { borderRadius: 3, columnWidth: '70%' } },
                    xaxis: { categories: movement.map((row) => shortDate(row.day)), tickAmount: 10 },
                    yaxis: { labels: { formatter: (value) => number(Math.round(value)) } },
                    tooltip: { y: { formatter: (value) => `${number(value)} ${unit}` } },
                }} series={[
                    { name: 'Nhập', data: movement.map((row) => row.incoming) },
                    { name: 'Xuất', data: movement.map((row) => row.outgoing) },
                ]} /> : <EmptyState>Chưa có biến động nhập xuất trong khoảng ngày này.</EmptyState>}
            </Panel>

            <Panel title="Cảnh báo kho" description="Dựa trên số dư và chứng từ hiện tại.">
                <div className="warehouse-alerts">
                    {alerts.length ? alerts.map(([count, text, href, danger]) => <Link key={text} to={href}
                        className={`warehouse-alert${danger ? ' warehouse-alert--danger' : ''}`}>
                        <AlertTriangle size={17} aria-hidden="true" />
                        <span><strong>{number(count)}</strong> {text}</span>
                        <ArrowRight size={14} aria-hidden="true" />
                    </Link>) : <div className="warehouse-alert warehouse-alert--ok">
                        <CircleCheck size={18} aria-hidden="true" /> Không có cảnh báo từ dữ liệu hiện có.
                    </div>}
                    {!hasMinimum && <Link to="/products" className="warehouse-alert-note">
                        Chưa thiết lập định mức tồn tối thiểu. <span>Cấu hình sản phẩm →</span>
                    </Link>}
                    {Number(summary.missingCostRows) > 0 && <p className="warehouse-alert-note text-warning-emphasis">
                        {number(summary.missingCostRows)} dòng tồn chưa có giá nhập, chưa được tính vào giá trị.
                    </p>}
                </div>
            </Panel>

            <Panel title="Giá trị tồn kho theo thời gian"
                description="Tái dựng số dư cuối ngày từ chứng từ kho, định giá bằng giá nhập gần nhất. Đây là ước tính, chưa phải giá trị sổ sách.">
                {values.some((value) => value !== null) ? <Chart type="area" height={240} options={{
                    ...baseChart,
                    colors: [palette[0]],
                    stroke: { curve: 'smooth', width: 2 },
                    fill: { type: 'gradient', gradient: { opacityFrom: 0.35, opacityTo: 0.05 } },
                    xaxis: { categories: data.valueHistory.map((row) => shortDate(row.day)), tickAmount: 8 },
                    yaxis: { labels: { formatter: compactMoney } },
                    tooltip: { y: { formatter: money } },
                }} series={[{ name: 'Giá trị ước tính', data: values }]} />
                    : <EmptyState>Chưa có chứng từ kho để tái dựng giá trị trong khoảng này.</EmptyState>}
                <p className="warehouse-footnote">{data.coverage?.firstMovementAt
                    ? `Chứng từ kho bắt đầu từ ${date(data.coverage.firstMovementAt)}; ngày trước đó không có giá trị tái dựng.`
                    : 'Chưa có dữ liệu biến động.'}</p>
            </Panel>

            <Panel title="Tỷ trọng tồn kho theo danh mục" description="Theo giá trị tồn, cùng cơ sở giá nhập gần nhất.">
                {data.categoryShare.length ? <>
                    <Chart type="donut" height={200} options={{
                        ...baseChart,
                        colors: palette,
                        stroke: { width: 1, colors: [brandColor('text')] },
                        fill: { opacity: 1 },
                        labels: data.categoryShare.map((row) => row.name),
                        legend: { show: false },
                        tooltip: { y: { formatter: money } },
                        plotOptions: { pie: { donut: { size: '62%' } } },
                    }} series={data.categoryShare.map((row) => Math.round(Number(row.value)))} />
                    <ul className="warehouse-legend">
                        {data.categoryShare.map((row, index) => <li key={row.name + index}>
                            <span style={{ background: palette[index % palette.length] }} />
                            <em title={row.name}>{row.name}</em>
                            <strong>{money(row.value)}</strong>
                        </li>)}
                    </ul>
                </> : <EmptyState>Chưa có tồn kho có giá nhập để tính tỷ trọng.</EmptyState>}
            </Panel>

            <Panel title="Top hàng xuất bán" description="Số lượng xuất kho theo đơn hàng (đã trừ hoàn kho do huỷ đơn) trong khoảng ngày đã chọn."
                action={<UnitSelect label="Đơn vị xuất bán" units={outgoingUnits} value={outgoingUnit} onChange={setOutgoingChoice} />}>
                {outgoing.length ? <Chart type="bar" height={Math.max(180, outgoing.length * 34 + 40)} options={{
                    ...baseChart,
                    colors: [palette[0]],
                    plotOptions: { bar: { horizontal: true, borderRadius: 3, barHeight: '60%' } },
                    xaxis: { categories: outgoing.map((row) => row.name), labels: { formatter: (value) => number(value) } },
                    yaxis: { labels: { maxWidth: 170 } },
                    tooltip: { y: { formatter: (value) => `${number(value)} ${outgoingUnit}` } },
                }} series={[{ name: 'Đã xuất bán', data: outgoing.map((row) => Number(row.quantity)) }]} />
                    : <EmptyState>Chưa có hàng xuất theo đơn trong khoảng ngày này.</EmptyState>}
            </Panel>
        </div>

        <Panel title="Ưu tiên nhập thêm" description="Tối đa 12 dòng tồn hết hàng hoặc dưới định mức, ít hàng nhất xếp trước."
            action={<Link to={stockLink} className="small fw-semibold">Xem tồn kho →</Link>}>
            {data.restock.length ? <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                    <thead><tr><th>Mặt hàng</th><th>Kho</th><th className="text-end">Còn tồn</th><th className="text-end">Định mức</th><th /></tr></thead>
                    <tbody>{data.restock.map((row) => <tr key={`${row.variantId}:${row.warehouseId}`}>
                        <td className="fw-semibold">{row.name}</td>
                        <td className="text-muted">{row.warehouseName}</td>
                        <td className={`text-end fw-semibold ${Number(row.quantity) <= 0 ? 'text-danger' : 'text-warning-emphasis'}`}>
                            {number(row.quantity)} {row.unit}
                        </td>
                        <td className="text-end">{row.minimum === null ? '—' : `${number(row.minimum)} ${row.unit}`}</td>
                        <td className="text-end"><Link to="/inventory/receipts" className="small fw-semibold">Nhập kho</Link></td>
                    </tr>)}</tbody>
                </table>
            </div> : <EmptyState>Không có mặt hàng cần nhập thêm.</EmptyState>}
        </Panel>

        <p className="warehouse-footnote">
            Cập nhật {new Date(data.generatedAt).toLocaleString('vi-VN')}. Tồn khác đơn vị được thống kê riêng.
        </p>
    </div>;
}

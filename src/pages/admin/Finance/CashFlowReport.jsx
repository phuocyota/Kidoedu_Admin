import { useEffect, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, Scale } from 'lucide-react';
import { EmptyState, Pagination, RequestState, SearchField, StatCard, StatusBadge, Toolbar } from '../../../components/admin/AdminUI';
import { businessDate, formatMoney } from '../Dashboard/dashboardData';
import { financeApi } from '../../../services/finance';

const SIZE = 50;
const TABS = [
    { key: 'ALL', label: 'Tất cả' },
    { key: 'RECEIVED', label: 'Phiếu thu (PT)' },
    { key: 'PAID', label: 'Phiếu chi (PC)' },
];
const METHOD_LABELS = { cod: 'Tiền mặt (COD)', momo: 'MoMo', vnpay: 'VNPay', vietqr: 'Chuyển khoản (VietQR)' };
const formatDateTime = (v) => (v ? new Date(v).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');

function useDebounced(value, ms = 350) {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => {
        const t = setTimeout(() => setDebounced(value), ms);
        return () => clearTimeout(t);
    }, [value, ms]);
    return debounced;
}

export default function CashFlowReport() {
    const today = businessDate();
    const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
    const [to, setTo] = useState(today);
    const [tab, setTab] = useState('ALL');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const q = useDebounced(search);

    const [summary, setSummary] = useState(null);
    const [list, setList] = useState({ data: [], total: 0 });
    const [request, setRequest] = useState({ loading: true, error: '' });
    const [attempt, setAttempt] = useState(0);
    const rangeError = from && to && from > to ? 'Từ ngày phải trước hoặc bằng đến ngày.' : '';

    useEffect(() => { setPage(1); }, [from, to, tab, q]);

    useEffect(() => {
        if (rangeError) return undefined;
        const controller = new AbortController();
        const range = { ...(from && { from }), ...(to && { to }) };
        setRequest({ loading: true, error: '' });
        Promise.all([
            financeApi.summary(range, controller.signal),
            financeApi.vouchers({ ...range, page, size: SIZE, ...(tab !== 'ALL' && { voucherType: tab }), ...(q.trim() && { search: q.trim() }) }, controller.signal),
        ]).then(([s, v]) => {
            setSummary(s.data);
            setList({ data: v.data?.data || [], total: v.data?.total || 0 });
            setRequest({ loading: false, error: '' });
        }).catch((err) => {
            if (controller.signal.aborted) return;
            setRequest({ loading: false, error: err?.response?.status === 403 ? 'Bạn chưa có quyền xem báo cáo thu chi.' : 'Không tải được dữ liệu thu chi.' });
        });
        return () => controller.abort();
    }, [from, to, tab, q, page, attempt, rangeError]);

    const pageCount = Math.max(1, Math.ceil(list.total / SIZE));
    const net = summary?.net ?? 0;

    return (
        <section aria-labelledby="cashflow-title">
            <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-3">
                <div>
                    <h2 id="cashflow-title" className="h5 mb-1">Thu chi</h2>
                    <p className="text-muted small mb-0">Phiếu thu lấy từ đơn đã thu tiền (đã thanh toán online, hoặc COD đã hoàn tất). Phiếu chi lấy từ phiếu nhập kho mua hàng.</p>
                </div>
                <div className="d-flex flex-wrap gap-2">
                    <label className="admin-field">Từ ngày
                        <input type="date" className="form-control" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
                    </label>
                    <label className="admin-field">Đến ngày
                        <input type="date" className="form-control" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
                    </label>
                </div>
            </div>

            {rangeError && <div className="alert alert-warning py-2" role="alert">{rangeError}</div>}

            <div className="admin-stat-grid mb-3">
                <StatCard icon={ArrowDownCircle} tone="green" label="Tổng thu" value={summary ? formatMoney(summary.totalReceipt) : '—'} note={summary ? `${summary.receiptCount} phiếu thu` : undefined} />
                <StatCard icon={ArrowUpCircle} tone="orange" label="Tổng chi" value={summary ? formatMoney(summary.totalPayment) : '—'} note={summary ? `${summary.paymentCount} phiếu chi` : undefined} />
                <StatCard icon={Scale} tone={net >= 0 ? 'blue' : 'orange'} label="Chênh lệch (thu − chi)" value={summary ? formatMoney(net) : '—'} accent />
            </div>

            <div className="card">
                <div className="d-flex flex-wrap gap-1 border-bottom px-3 pt-2" role="tablist" aria-label="Loại phiếu">
                    {TABS.map((t) => (
                        <button key={t.key} type="button" role="tab" aria-selected={tab === t.key}
                            className={`btn btn-link text-decoration-none rounded-0 px-3 py-2 ${tab === t.key ? 'fw-bold border-bottom border-2 border-primary' : 'text-secondary'}`}
                            onClick={() => setTab(t.key)}>
                            {t.label}
                        </button>
                    ))}
                </div>
                <Toolbar>
                    <SearchField label="Tìm phiếu" placeholder="Số phiếu, mã đơn, đối tượng, diễn giải" value={search} onChange={(e) => setSearch(e.target.value)} />
                </Toolbar>
                {request.loading || request.error ? (
                    <RequestState {...request} retry={() => setAttempt((n) => n + 1)} />
                ) : (
                    <div className="table-responsive">
                        <table className="table table-hover align-middle mb-0">
                            <thead>
                                <tr>
                                    <th scope="col">Số phiếu</th>
                                    <th scope="col">Thời gian</th>
                                    <th scope="col">Tham chiếu</th>
                                    <th scope="col">Đối tượng</th>
                                    <th scope="col" className="text-end">Tổng tiền</th>
                                    <th scope="col">Hình thức</th>
                                    <th scope="col">Loại phiếu</th>
                                    <th scope="col" style={{ minWidth: 280 }}>Diễn giải</th>
                                </tr>
                            </thead>
                            <tbody>
                                {list.data.length === 0 && <tr><td colSpan={8}><EmptyState>Không có phiếu nào trong khoảng thời gian này.</EmptyState></td></tr>}
                                {list.data.map((v) => {
                                    const receipt = v.type === 'RECEIPT';
                                    return (
                                        <tr key={v.id}>
                                            <td className="fw-semibold text-nowrap">{v.code}</td>
                                            <td className="text-nowrap">{formatDateTime(v.time)}</td>
                                            <td className="text-nowrap">{v.reference?.code || '—'}</td>
                                            <td>{v.object || '—'}</td>
                                            <td className={`text-end fw-semibold text-nowrap ${receipt ? 'text-success' : 'text-danger'}`}>
                                                {receipt ? '+' : '−'}{formatMoney(v.amount)}
                                            </td>
                                            <td className="text-nowrap">{METHOD_LABELS[v.paymentMethod] || '—'}</td>
                                            <td><StatusBadge tone={receipt ? 'positive' : 'negative'}>{receipt ? 'Phiếu thu' : 'Phiếu chi'}</StatusBadge></td>
                                            <td>{v.description}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
                {!request.loading && !request.error && (
                    <Pagination label="Phân trang thu chi" page={page} pageCount={pageCount} total={list.total}
                        hasNext={page < pageCount} onPrevious={() => setPage((p) => p - 1)} onNext={() => setPage((p) => p + 1)} />
                )}
            </div>
        </section>
    );
}

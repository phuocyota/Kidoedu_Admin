import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import InventoryModal from './InventoryModal';
import InventoryViewModal from './InventoryViewModal';
import { inventoryApi } from '../../../services/inventory';
import { hasPermission } from '../../../utils/permission';
import { useDebounce } from '../../../hooks/useDebounce';

const limit = 20;
const dateDisplay = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
const isoDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
const numberDisplay = new Intl.NumberFormat('vi-VN');
const formatDate = (value) => value ? dateDisplay.format(new Date(value)) : '—';
const formatIso = (value) => value ? isoDate.format(new Date(value)) : '';
const fields = { type: '', supplierId: '', fromDate: '', toDate: '', minTotal: '', maxTotal: '' };

export default function InventoryReceipts() {
    const [searchParams] = useSearchParams();
    const warehouseId = Number(searchParams.get('warehouseId')) || undefined;
    const [kind, setKind] = useState('receipt');
    const issue = kind === 'issue';
    const [search, setSearch] = useState('');
    const q = useDebounce(search.trim(), 300);
    const [filters, setFilters] = useState(fields);
    const [page, setPage] = useState(1);
    const [revision, setRevision] = useState(0);
    const [result, setResult] = useState(null);
    const [warehouses, setWarehouses] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [optionsError, setOptionsError] = useState(false);
    const [showCreate, setShowCreate] = useState(false);
    const [detail, setDetail] = useState(null);
    const [detailError, setDetailError] = useState('');
    const [opening, setOpening] = useState(false);
    const [notice, setNotice] = useState('');
    const [optionsVersion, setOptionsVersion] = useState(0);
    const refresh = () => setRevision((current) => current + 1);
    const activeWarehouse = warehouses.find((warehouse) => Number(warehouse.warehouseId) === warehouseId);
    const filterError = filters.fromDate && filters.toDate && filters.fromDate > filters.toDate
        ? 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.'
        : !issue && filters.minTotal !== '' && filters.maxTotal !== '' && Number(filters.minTotal) > Number(filters.maxTotal)
            ? 'Giá trị tối thiểu phải nhỏ hơn hoặc bằng giá trị tối đa.'
            : '';
    const requestKey = JSON.stringify([kind, warehouseId, page, q, filters, revision]);
    const loading = !filterError && result?.key !== requestKey;
    const rows = result?.key === requestKey ? result.rows : [];
    const totalPages = result?.key === requestKey ? result.totalPages : 1;
    const error = result?.key === requestKey && result.error;

    useEffect(() => {
        const controller = new AbortController();
        setOptionsError(false);
        Promise.allSettled([
            inventoryApi.getWarehouses(controller.signal),
            inventoryApi.getSuppliers(controller.signal),
        ]).then(([warehouseResult, supplierResult]) => {
            if (controller.signal.aborted) return;
            if (warehouseResult.status === 'fulfilled') setWarehouses(warehouseResult.value.data);
            if (supplierResult.status === 'fulfilled') {
                const { data } = supplierResult.value;
                setSuppliers(Array.isArray(data) ? data : data?.data ?? []);
            }
            setOptionsError(warehouseResult.status === 'rejected' || supplierResult.status === 'rejected');
        });
        return () => controller.abort();
    }, [optionsVersion]);

    useEffect(() => {
        if (filterError) return undefined;
        const controller = new AbortController();
        const receiptFilters = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ''));
        inventoryApi.list(kind, issue ? { warehouseId } : { warehouseId, page, limit, ...receiptFilters, q: q || undefined }, controller.signal)
            .then(({ data }) => {
                if (controller.signal.aborted) return;
                if (issue) {
                    const filtered = data.filter((row) => {
                        const day = formatIso(row.issueDate);
                        return (!warehouseId || Number(row.warehouseId) === warehouseId)
                            && (!q || row.issueCode.toLowerCase().includes(q.toLowerCase()))
                            && (!filters.fromDate || day >= filters.fromDate)
                            && (!filters.toDate || day <= filters.toDate);
                    });
                    const pages = Math.max(1, Math.ceil(filtered.length / limit));
                    if (page > pages) return setPage(pages);
                    setResult({ key: requestKey, rows: filtered.slice((page - 1) * limit, page * limit), totalPages: pages });
                } else {
                    const pages = Math.max(1, data.totalPages);
                    if (page > pages) return setPage(pages);
                    setResult({ key: requestKey, rows: data.data, totalPages: pages });
                }
            }).catch(() => {
                if (!controller.signal.aborted) setResult({ key: requestKey, rows: [], totalPages: 1, error: true });
            });
        return () => controller.abort();
    }, [kind, issue, warehouseId, page, q, filters, filterError, requestKey]);

    const setField = (name, value) => {
        setFilters((current) => ({ ...current, [name]: value }));
        setPage(1);
    };

    const reset = () => {
        setFilters(fields);
        setPage(1);
        setSearch('');
    };

    const openDetail = async (row) => {
        setDetailError('');
        setOpening(true);
        try {
            const { data } = await inventoryApi.detail(kind, issue ? row.issueId : row.receiptId);
            if (!data) throw new Error('Missing inventory record');
            setDetail(issue ? { ...data, type: 'export', receiptCode: data.issueCode, createdAt: data.issueDate, quantityOnly: true } : data);
        } catch {
            setDetailError('Không tải được chi tiết. Hãy bấm vào mã phiếu để thử lại.');
        } finally {
            setOpening(false);
        }
    };

    return (
        <div className="card shadow-sm">
            <div className="card-body">
                <div className="d-flex flex-wrap gap-2 justify-content-between align-items-start mb-3">
                    <div>
                        <h2 className="h5 mb-1">Phiếu kho{activeWarehouse ? ` · ${activeWarehouse.warehouseName}` : ''}</h2>
                        <Link to="/ware-house">Danh sách kho</Link>
                    </div>
                    {hasPermission(['inventory.create']) && <button type="button" className="btn btn-primary" disabled={!warehouses.length}
                        onClick={() => { setNotice(''); setShowCreate(true); }}>{issue ? 'Tạo phiếu xuất kho' : 'Tạo phiếu nhập kho'}</button>}
                </div>
                {optionsError && <div className="alert alert-warning" role="alert">Không tải được một số danh mục.{' '}
                    <button type="button" className="btn btn-link p-0" onClick={() => setOptionsVersion((current) => current + 1)}>Thử lại</button></div>}
                {notice && <div className="alert alert-success" role="status">{notice}</div>}
                <div className="nav nav-pills gap-1 mb-3" aria-label="Nhóm phiếu kho">
                    {[['receipt', 'Phiếu nhập và lịch sử'], ['issue', 'Phiếu xuất kho']].map(([value, label]) => (
                        <button key={value} type="button" className={`nav-link ${kind === value ? 'active' : ''}`} aria-pressed={kind === value}
                            onClick={() => { if (kind !== value) { setKind(value); reset(); setNotice(''); setDetailError(''); } }}>{label}</button>
                    ))}
                </div>
                <div className="row g-2 align-items-end mb-3">
                    <label className="col-12 col-lg-4 form-label mb-0">Tìm kiếm
                        <input className="form-control" type="search" placeholder={issue ? 'Mã phiếu xuất' : 'Mã phiếu hoặc nhà cung cấp'}
                            value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
                    </label>
                    {!issue && <label className="col-6 col-lg form-label mb-0">Nhà cung cấp
                        <select className="form-select" value={filters.supplierId} onChange={(event) => setField('supplierId', event.target.value)}>
                            <option value="">Tất cả</option>
                            {suppliers.map((s) => <option key={s.supplierId} value={s.supplierId}>{s.supplierName}</option>)}
                        </select>
                    </label>}
                    <label className="col-6 col-lg form-label mb-0">Từ ngày
                        <input className="form-control" type="date" value={filters.fromDate} onChange={(event) => setField('fromDate', event.target.value)} />
                    </label>
                    <label className="col-6 col-lg form-label mb-0">Đến ngày
                        <input className="form-control" type="date" value={filters.toDate} onChange={(event) => setField('toDate', event.target.value)} />
                    </label>
                    <div className="col-auto">
                        <button type="button" className="btn btn-outline-secondary" onClick={reset}>Xóa bộ lọc</button>
                    </div>
                    {!issue && <>
                        <label className="col-6 col-lg-3 form-label mb-0">Loại phiếu lưu
                            <select className="form-select" value={filters.type} onChange={(event) => setField('type', event.target.value)}>
                                <option value="">Tất cả</option><option value="import">Phiếu nhập</option><option value="export">Phiếu xuất cũ</option>
                            </select>
                        </label>
                        {[['minTotal', 'Tổng tiền từ (₫)'], ['maxTotal', 'Tổng tiền đến (₫)']].map(([name, label]) => (
                            <label className="col-6 col-lg-3 form-label mb-0" key={name}>{label}
                                <input className="form-control" type="number" min={0} value={filters[name]}
                                    onChange={(event) => setField(name, event.target.value)} />
                            </label>
                        ))}
                    </>}
                </div>
                {detailError && <div className="alert alert-danger" role="alert">{detailError}</div>}
                {filterError && <div className="alert alert-warning" role="alert">{filterError}</div>}
                {error && <div className="alert alert-danger" role="alert">Không tải được danh sách phiếu.{' '}
                    <button type="button" className="btn btn-link p-0" onClick={refresh}>Thử lại</button></div>}
                {!error && !filterError && <div className="table-responsive" aria-busy={loading}>
                    <table className="table table-hover align-middle">
                        <thead className="table-light">
                            <tr><th>Mã phiếu</th><th>Loại</th><th>Ngày</th>{!issue && <><th>Nhà cung cấp</th><th>Tổng tiền</th></>}<th>Ghi chú</th></tr>
                        </thead>
                        <tbody>
                            {loading && <tr><td colSpan={issue ? 4 : 6} className="text-center py-4" role="status">Đang tải…</td></tr>}
                            {!loading && !rows.length && <tr><td colSpan={issue ? 4 : 6} className="text-center text-muted py-4">Không tìm thấy phiếu.</td></tr>}
                            {rows.map((row) => <tr key={issue ? row.issueId : row.receiptId}>
                                <td><button type="button" className="btn btn-link p-0 text-nowrap" disabled={opening}
                                    onClick={() => openDetail(row)}>{issue ? row.issueCode : row.receiptCode}</button></td>
                                <td className="text-nowrap">{issue || row.type === 'export' ? 'Xuất kho' : 'Nhập kho'}</td>
                                <td className="text-nowrap">{formatDate(issue ? row.issueDate : row.receiptDate || row.createdAt)}</td>
                                {!issue && <><td>{row.supplier?.supplierName || '—'}</td><td className="text-nowrap">{numberDisplay.format(row.totalAmount || 0)} ₫</td></>}
                                <td>{row.note || '—'}</td>
                            </tr>)}
                        </tbody>
                    </table>
                </div>}
                {!loading && totalPages > 1 && <nav className="d-flex justify-content-center align-items-center gap-2 mt-3" aria-label="Phân trang phiếu kho">
                    <button type="button" className="btn btn-outline-secondary" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Trước</button>
                    <span>Trang {page} / {totalPages}</span>
                    <button type="button" className="btn btn-outline-secondary" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>Sau</button>
                </nav>}
            </div>
            {showCreate && <InventoryModal kind={kind} warehouseId={warehouseId} warehouses={warehouses}
                onClose={() => setShowCreate(false)} onSaved={() => {
                    setShowCreate(false);
                    reset();
                    setNotice(issue ? 'Đã tạo phiếu xuất kho.' : 'Đã tạo phiếu nhập kho.');
                    refresh();
                }} />}
            {detail && <InventoryViewModal show data={detail} onClose={() => setDetail(null)} />}
        </div>
    );
}

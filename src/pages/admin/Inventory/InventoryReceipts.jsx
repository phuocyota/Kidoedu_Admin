import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { DataTable, FormField, Pagination, RequestState, SearchField, Toolbar } from '../../../components/admin/AdminUI';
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

/** Danh sách phiếu nhập (kind=receipt) hoặc phiếu xuất (kind=issue); tạo phiếu mở màn <list>/new. */
export default function InventoryReceipts({ kind }) {
    const [searchParams, setSearchParams] = useSearchParams();
    const location = useLocation();
    const navigate = useNavigate();
    const warehouseId = Number(searchParams.get('warehouseId')) || undefined;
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
    const [detail, setDetail] = useState(null);
    const [detailError, setDetailError] = useState('');
    const [opening, setOpening] = useState(false);
    const [notice, setNotice] = useState(location.state?.notice ?? '');
    const [optionsVersion, setOptionsVersion] = useState(0);
    const refresh = () => setRevision((current) => current + 1);

    useEffect(() => {
        if (location.state?.notice) navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: null });
    }, [location, navigate]);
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
    const total = result?.key === requestKey ? result.total : undefined;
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
                    setResult({ key: requestKey, rows: filtered.slice((page - 1) * limit, page * limit), totalPages: pages, total: filtered.length });
                } else {
                    const pages = Math.max(1, data.totalPages);
                    if (page > pages) return setPage(pages);
                    setResult({ key: requestKey, rows: data.data, totalPages: pages, total: data.total });
                }
            }).catch(() => {
                if (!controller.signal.aborted) setResult({ key: requestKey, rows: [], totalPages: 1, error: true });
            });
        return () => controller.abort();
    }, [kind, issue, warehouseId, page, q, filters, filterError, requestKey]);

    const changeWarehouse = (value) => {
        const next = new URLSearchParams(searchParams);
        if (value) next.set('warehouseId', value); else next.delete('warehouseId');
        setSearchParams(next, { replace: true });
        setPage(1);
    };
    const warehouseName = (row) => row.warehouse?.warehouseName
        ?? warehouses.find((warehouse) => Number(warehouse.warehouseId) === Number(row.warehouseId))?.warehouseName ?? '—';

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

    const columns = [
        { key: 'date', label: 'Ngày hạch toán', render: (row) => formatDate(issue ? row.issueDate : row.receiptDate || row.createdAt) },
        { key: 'code', label: 'Số chứng từ', render: (row) => <button type="button" className="btn btn-link p-0 text-nowrap"
            disabled={opening} onClick={() => openDetail(row)}>{issue ? row.issueCode : row.receiptCode}</button> },
        { key: 'warehouse', label: 'Kho', render: (row) => <span className="text-nowrap">{warehouseName(row)}</span> },
        { key: 'note', label: 'Diễn giải', render: (row) => row.note || '—' },
        { key: 'type', label: 'Loại', render: (row) => issue || row.type === 'export' ? 'Xuất kho' : 'Nhập kho' },
        ...(!issue ? [
            { key: 'supplier', label: 'Nhà cung cấp', render: (row) => row.supplier?.supplierName || '—' },
            { key: 'totalAmount', label: 'Tổng tiền', render: (row) => <span className="text-nowrap">{numberDisplay.format(row.totalAmount || 0)} ₫</span> },
        ] : []),
    ];
    const pageAmount = rows.reduce((sum, row) => sum + Number(row.totalAmount || 0), 0);

    return (
        <div className="card shadow-sm">
            <div className="card-body">
                <div className="d-flex flex-wrap gap-2 justify-content-between align-items-start mb-3">
                    <div>
                        <h2 className="h5 mb-1">{issue ? 'Phiếu xuất kho' : 'Phiếu nhập kho'}{activeWarehouse ? ` · ${activeWarehouse.warehouseName}` : ''}</h2>
                        <Link to="/ware-house">Danh sách kho</Link>
                    </div>
                    {hasPermission(['inventory.create']) && <Link className="btn btn-primary"
                        to={{ pathname: 'new', search: warehouseId ? `?warehouseId=${warehouseId}` : '' }}>
                        {issue ? 'Tạo phiếu xuất kho' : 'Tạo phiếu nhập kho'}
                    </Link>}
                </div>
                {optionsError && <div className="alert alert-warning" role="alert">Không tải được một số danh mục.{' '}
                    <button type="button" className="btn btn-link p-0" onClick={() => setOptionsVersion((current) => current + 1)}>Thử lại</button></div>}
                {notice && <div className="alert alert-success" role="status">{notice}</div>}
            </div>
            <Toolbar more={<>
                <FormField label="Từ ngày">
                    <input className="form-control" type="date" value={filters.fromDate} onChange={(event) => setField('fromDate', event.target.value)} />
                </FormField>
                <FormField label="Đến ngày">
                    <input className="form-control" type="date" value={filters.toDate} onChange={(event) => setField('toDate', event.target.value)} />
                </FormField>
                {!issue && [['minTotal', 'Tổng tiền từ (₫)'], ['maxTotal', 'Tổng tiền đến (₫)']].map(([name, label]) =>
                    <FormField label={label} key={name}>
                        <input className="form-control" type="number" min={0} value={filters[name]}
                            onChange={(event) => setField(name, event.target.value)} />
                    </FormField>
                )}
                <button type="button" className="btn btn-outline-secondary align-self-end" onClick={reset}>Xóa bộ lọc</button>
            </>}>
                <SearchField label="Tìm kiếm phiếu kho" placeholder={issue ? 'Tìm mã phiếu xuất' : 'Tìm mã phiếu hoặc nhà cung cấp'}
                    value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
                <select className="form-select" aria-label="Kho" value={warehouseId ?? ''}
                    onChange={(event) => changeWarehouse(event.target.value)}>
                    <option value="">Tất cả kho</option>
                    {warehouses.map((warehouse) => <option key={warehouse.warehouseId} value={warehouse.warehouseId}>{warehouse.warehouseName}</option>)}
                </select>
                {!issue && <>
                    <select className="form-select" aria-label="Nhà cung cấp" value={filters.supplierId}
                        onChange={(event) => setField('supplierId', event.target.value)}>
                        <option value="">Tất cả nhà cung cấp</option>
                        {suppliers.map((supplier) => <option key={supplier.supplierId} value={supplier.supplierId}>{supplier.supplierName}</option>)}
                    </select>
                    <select className="form-select" aria-label="Loại phiếu lưu" value={filters.type}
                        onChange={(event) => setField('type', event.target.value)}>
                        <option value="">Tất cả loại phiếu</option>
                        <option value="import">Phiếu nhập</option><option value="export">Phiếu xuất cũ</option>
                    </select>
                </>}
            </Toolbar>
            <RequestState error={detailError} />
            {filterError && <div className="alert alert-warning m-3" role="alert">{filterError}</div>}
            <RequestState loading={loading} error={error ? 'Không tải được danh sách phiếu.' : ''} retry={refresh} />
            {!loading && !error && !filterError && <>
                <DataTable columns={columns} rows={rows} rowKey={(row) => issue ? row.issueId : row.receiptId} empty="Không tìm thấy phiếu."
                    footer={!issue && <tr><th colSpan={columns.length - 1} scope="row">Tổng cộng trên trang</th>
                        <td>{numberDisplay.format(pageAmount)} ₫</td></tr>} />
                <Pagination label="Phân trang phiếu kho" page={page} pageCount={totalPages} total={total}
                    hasNext={page < totalPages} onPrevious={() => setPage((current) => current - 1)}
                    onNext={() => setPage((current) => current + 1)} />
            </>}
            {detail && <InventoryViewModal show data={detail} onClose={() => setDetail(null)} />}
        </div>
    );
}

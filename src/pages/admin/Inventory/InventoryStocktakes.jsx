import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog, DataTable, FormField, PageHeader, RequestState, StatusBadge } from '../../../components/admin/AdminUI';
import { inventoryApi } from '../../../services/inventory';
import { hasPermission } from '../../../utils/permission';
import { CursorNav, SelectField, StocktakeProductPicker, WarehouseField } from './InventoryFields';
import { formatDateTime, formatQty, stocktakeStatuses } from './inventoryFormData';
import { useCountsKey, useCursorPagination, useDocumentKey, useInventoryAction, useInventoryQuery } from './inventoryHooks';

const countsPerRequest = 500;
const stocktakeUrl = (id) => `/inventory/stocktakes/${id}`;
const statusTone = { COUNTING: 'warning', SUBMITTED: 'info', COMPLETED: 'positive', CANCELLED: 'negative' };
const productLabel = (row) => [row.productName || `SKU #${row.productDetailId}`, row.detailName, row.sku].filter(Boolean).join(' · ');
const lineKey = (line) => line.lineId ?? `extra:${line.productDetailId}:${line.batchId ?? ""}`;

function StocktakeStatus({ record }) {
    return <StatusBadge tone={statusTone[record.status]}>{record.statusLabel || stocktakeStatuses[record.status] || record.status}</StatusBadge>;
}

const stocktakeColumns = [
    { key: 'stocktakeNo', label: 'Số phiếu', render: (row) => <Link className="fw-semibold text-nowrap" to={stocktakeUrl(row.id)}>{row.stocktakeNo}</Link> },
    { key: 'warehouseName', label: 'Kho' },
    { key: 'status', label: 'Trạng thái', render: (row) => <StocktakeStatus record={row} /> },
    { key: 'freeze', label: 'Khoá xuất nhập', render: (row) => row.freeze ? 'Có' : 'Không' },
    { key: 'createdAt', label: 'Ngày tạo', render: (row) => formatDateTime(row.createdAt) },
];

export function InventoryStocktakes() {
    const [warehouseId, setWarehouseId] = useState('');
    const [status, setStatus] = useState('');
    const pagination = useCursorPagination();
    const { cursor } = pagination;
    const warehouses = useInventoryQuery(inventoryApi.getWarehouses, 'warehouses');
    const load = useCallback((signal) => inventoryApi.stocktakes({
        warehouseId: Number(warehouseId) || undefined, status: status || undefined, cursor: cursor ?? undefined,
    }, signal), [warehouseId, status, cursor]);
    const query = useInventoryQuery(load, JSON.stringify([warehouseId, status, cursor]));

    return <section className="admin-page">
        <PageHeader title="Kiểm kho" actions={hasPermission(['inventory.stocktake']) &&
            <Link className="btn btn-primary" to="/inventory/stocktakes/new"><i className="bi bi-plus-lg me-2" aria-hidden="true" />Tạo phiếu kiểm kho</Link>} />
        <div className="card">
            <div className="card-body">
                <div className="admin-filters">
                    <WarehouseField warehouses={warehouses.data} value={warehouseId} onChange={(event) => { setWarehouseId(event.target.value); pagination.reset(); }} />
                    <SelectField label="Trạng thái" options={stocktakeStatuses} placeholder="Tất cả trạng thái" value={status}
                        onChange={(event) => { setStatus(event.target.value); pagination.reset(); }} />
                </div>
                <RequestState error={warehouses.error} retry={warehouses.retry} />
                <RequestState {...query} />
            </div>
            {query.data && <>
                <DataTable columns={stocktakeColumns} rows={query.data.data} rowKey={(row) => row.id} empty="Không có phiếu kiểm kho phù hợp." />
                <CursorNav pagination={pagination} nextCursor={query.data.nextCursor} label="Phân trang phiếu kiểm kho" />
            </>}
        </div>
    </section>;
}

function BackLink() {
    return <Link className="admin-back" to="/inventory/stocktakes"><i className="bi bi-arrow-left" aria-hidden="true" /> Kiểm kho</Link>;
}

export function CreateInventoryStocktake() {
    const navigate = useNavigate();
    const warehouses = useInventoryQuery(inventoryApi.getWarehouses, 'warehouses');
    const action = useInventoryAction();
    const documentKey = useDocumentKey();
    const [warehouseId, setWarehouseId] = useState('');
    const [scope, setScope] = useState('all');
    const [products, setProducts] = useState([]);
    const [freeze, setFreeze] = useState(true);
    const [note, setNote] = useState('');

    const save = async (event) => {
        event.preventDefault();
        if (scope === 'selected' && !products.length) return action.setError('Hãy thêm ít nhất một SKU.');
        let record;
        const saved = await action.run(async () => {
            ({ data: record } = await inventoryApi.createStocktake({
                warehouseId: Number(warehouseId), freeze,
                ...(scope === 'selected' && { productDetailIds: products.map((row) => row.productDetailId) }),
                ...(note.trim() && { note: note.trim() }),
            }, documentKey.key));
        });
        if (saved) { documentKey.renew(); navigate(stocktakeUrl(record.id), { replace: true }); }
    };

    return <section className="admin-page">
        <BackLink />
        <PageHeader title="Tạo phiếu kiểm kho" />
        <RequestState {...warehouses} />
        {warehouses.data && <form className="card" onSubmit={save}>
            <div className="card-body admin-form-body">
                <fieldset disabled={action.pending}>
                    <div className="admin-field-grid mb-3">
                        <WarehouseField warehouses={warehouses.data} value={warehouseId} required onChange={(event) => setWarehouseId(event.target.value)} />
                        <SelectField label="Phạm vi" options={{ all: 'Toàn kho', selected: 'Chọn SKU' }} value={scope} onChange={(event) => setScope(event.target.value)} />
                    </div>
                    {scope === 'selected' && <div className="admin-form-line mb-3">
                        <StocktakeProductPicker disabled={action.pending} onAdd={(item) => setProducts((rows) =>
                            rows.some((row) => row.productDetailId === item.productDetailId) ? rows : [...rows, item])} />
                        {products.length > 0 && <ul className="list-group mt-3">
                            {products.map((row) => <li key={row.productDetailId} className="list-group-item d-flex align-items-center justify-content-between gap-2">
                                {productLabel(row)}
                                <button type="button" className="btn btn-sm btn-outline-secondary" aria-label={`Bỏ ${productLabel(row)}`}
                                    onClick={() => setProducts((rows) => rows.filter((item) => item.productDetailId !== row.productDetailId))}>Bỏ</button>
                            </li>)}
                        </ul>}
                    </div>}
                    <label className="form-check mb-3">
                        <input className="form-check-input" type="checkbox" checked={freeze} onChange={(event) => setFreeze(event.target.checked)} />
                        Khoá xuất nhập khi bắt đầu kiểm kho
                    </label>
                    <FormField label="Ghi chú"><textarea className="form-control" rows={2} value={note} onChange={(event) => setNote(event.target.value)} /></FormField>
                </fieldset>
                {action.error && <div className="mt-3"><RequestState error={action.error} /></div>}
            </div>
            <div className="card-footer admin-form-actions">
                <button className="btn btn-primary" type="submit" disabled={action.pending}>{action.pending ? 'Đang tạo…' : 'Tạo phiếu'}</button>
            </div>
        </form>}
    </section>;
}

function StocktakeDecision({ cancel, record, onClose, onSaved }) {
    const [note, setNote] = useState('');
    const action = useInventoryAction();
    const documentKey = useDocumentKey();
    const verb = cancel ? 'Huỷ phiếu' : 'Hoàn tất kiểm kho';
    const submit = async () => {
        let updated;
        const saved = await action.run(async () => {
            const field = cancel ? 'reason' : 'note';
            ({ data: updated } = await inventoryApi.stocktakeAction(record.id, cancel ? 'cancel' : 'complete',
                note.trim() ? { [field]: note.trim() } : {}, documentKey.key));
        });
        if (saved) { documentKey.renew(); onSaved(updated); }
    };

    return <ConfirmDialog title={verb} confirmLabel={verb} onClose={onClose} onConfirm={submit} {...action}>
        <p>{cancel ? 'Xác nhận huỷ phiếu và kết thúc kiểm kho?' : 'Xác nhận ghi sổ các chênh lệch kiểm kho?'}</p>
        <FormField label={cancel ? 'Lý do huỷ' : 'Ghi chú'}>
            <textarea className="form-control" rows={2} value={note} maxLength={cancel ? 64 : 2000} onChange={(event) => setNote(event.target.value)} />
        </FormField>
    </ConfirmDialog>;
}

export function InventoryStocktakeDetail() {
    const { id } = useParams();
    const load = useCallback((signal) => inventoryApi.stocktake(id, signal), [id]);
    const query = useInventoryQuery(load, id);
    return <section className="admin-page">
        <BackLink />
        {query.data ? <StocktakeDetail key={id} initial={query.data} onReload={query.retry} /> : <>
            <PageHeader title="Chi tiết kiểm kho" />
            <RequestState {...query} />
        </>}
    </section>;
}

function StocktakeDetail({ initial, onReload }) {
    const [record, setRecord] = useState(initial);
    const [counts, setCounts] = useState({});
    const [extras, setExtras] = useState([]);
    const [search, setSearch] = useState('');
    const [notice, setNotice] = useState('');
    const [decision, setDecision] = useState('');
    const action = useInventoryAction();
    const startKey = useDocumentKey();
    const submitKey = useDocumentKey();
    const countsKey = useCountsKey();
    const canCount = hasPermission(['inventory.stocktake']);
    const canApprove = record.canApprove && hasPermission(['inventory.stocktake.approve']);
    const seeLedger = !record.blind && hasPermission(['inventory.stocktake.approve']);
    const counting = record.status === 'COUNTING' && canCount;
    const allLines = [...record.lines, ...extras];
    const query = search.trim().toLocaleLowerCase('vi');
    const visibleLines = allLines.filter((line) => !query || `${productLabel(line)} ${line.productDetailId} ${line.batchNumber ?? ''}`.toLocaleLowerCase('vi').includes(query));

    const applyCounts = (line, value) => setCounts((previous) => ({ ...previous, [lineKey(line)]: value }));
    const countValue = (line) => counts[lineKey(line)] ?? line.countedQuantity ?? '';
    const addExtra = (item) => {
        if (allLines.some((row) => row.productDetailId === item.productDetailId && (row.batchId ?? null) === (item.batchId ?? null))) {
            action.setError('SKU và lô này đã có dòng đếm trong phiếu.');
            return;
        }
        setSearch('');
        action.setError('');
        setExtras((rows) => [...rows, item]);
    };

    const start = () => {
        setNotice('');
        action.run(async () => {
            const { data } = await inventoryApi.stocktakeAction(record.id, 'start', undefined, startKey.key);
            startKey.renew();
            setRecord(data);
        });
    };

    const saveCounts = (submit) => {
        setNotice('');
        const pendingLines = allLines.filter((line) => Object.hasOwn(counts, lineKey(line)) || !line.lineId);
        const valid = (line) => countValue(line) !== '' && Number.isFinite(Number(countValue(line))) && Number(countValue(line)) >= 0;
        if (pendingLines.some((line) => !valid(line))) return action.setError('Hãy nhập số lượng từ 0 cho các dòng đã sửa và hàng ngoài danh sách.');
        if (submit && allLines.some((line) => !valid(line))) return action.setError('Hãy nhập số đếm cho tất cả dòng trước khi gửi.');
        action.run(async () => {
            for (let offset = 0; offset < pendingLines.length; offset += countsPerRequest) {
                const current = pendingLines.slice(offset, offset + countsPerRequest);
                const payload = { counts: current.map((line) => ({
                    ...(line.lineId ? { lineId: line.lineId } : {
                        productDetailId: line.productDetailId, ...(line.batchId && { batchId: line.batchId }),
                    }),
                    countedQuantity: Number(countValue(line)),
                })) };
                const { data } = await inventoryApi.stocktakeAction(record.id, 'counts', payload, countsKey.forPayload(payload));
                countsKey.reset();
                const savedKeys = new Set(current.map(lineKey));
                setRecord(data);
                setCounts((draft) => Object.fromEntries(Object.entries(draft).filter(([key]) => !savedKeys.has(key))));
                setExtras((draft) => draft.filter((line) => !savedKeys.has(lineKey(line))));
            }
            if (submit) {
                const { data } = await inventoryApi.stocktakeAction(record.id, 'submit', undefined, submitKey.key);
                submitKey.renew();
                setRecord(data);
            }
            setNotice(submit ? 'Đã gửi phiếu kiểm kho.' : 'Đã lưu số đếm.');
        });
    };

    const columns = [
        { key: 'productName', label: 'SKU / Sản phẩm', render: (line) => <>
            {productLabel(line)}{!line.lineId && <div className="d-flex flex-wrap gap-2 align-items-baseline">
                <small className="text-muted">Hàng ngoài danh sách</small>
                <button type="button" className="btn btn-link btn-sm p-0" disabled={action.pending} onClick={() => {
                    setExtras((rows) => rows.filter((row) => lineKey(row) !== lineKey(line)));
                    setCounts(({ [lineKey(line)]: removed, ...remaining }) => remaining);
                }}>Bỏ dòng</button>
            </div>}
        </> },
        { key: 'batchNumber', label: 'Lô' },
        ...(seeLedger ? [{ key: 'expectedQuantity', label: 'Sổ sách', render: (line) => formatQty(line.expectedQuantity) }] : []),
        {
            key: 'countedQuantity', label: 'Số đếm', render: (line) => counting
                ? <input aria-label={`Số đếm ${productLabel(line)}${line.batchNumber ? ` · ${line.batchNumber}` : ''}`}
                    className="form-control admin-count-input" type="number" min={0} step="any" disabled={action.pending}
                    value={countValue(line)} onChange={(event) => applyCounts(line, event.target.value)} />
                : formatQty(line.countedQuantity),
        },
        ...(seeLedger ? [{
            key: 'difference', label: 'Chênh lệch', render: (line) => {
                if (line.difference == null) return '—';
                const difference = Number(line.difference);
                const tone = difference > 0 ? 'positive' : difference < 0 ? 'negative' : 'neutral';
                return <StatusBadge tone={tone}>{difference > 0 ? '+' : ''}{formatQty(difference)}</StatusBadge>;
            },
        }] : []),
    ];

    return <>
        <PageHeader title={record.stocktakeNo} actions={<div className="admin-page-actions">
            {record.status === 'DRAFT' && canCount && <button className="btn btn-primary" type="button" onClick={start} disabled={action.pending}>
                {action.pending ? 'Đang bắt đầu…' : 'Bắt đầu'}
            </button>}
            {record.status === 'SUBMITTED' && canApprove && <button className="btn btn-primary" type="button" onClick={() => setDecision('complete')}>Hoàn tất</button>}
            {['DRAFT', 'COUNTING', 'SUBMITTED'].includes(record.status) && canApprove &&
                <button className="btn btn-outline-danger" type="button" onClick={() => setDecision('cancel')} disabled={action.pending}>Huỷ phiếu</button>}
        </div>} />
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        <RequestState error={action.error} />
        <div className="card mb-3"><div className="card-body">
            <dl className="admin-facts">
                <div><dt>Kho</dt><dd>{record.warehouseName}</dd></div>
                <div><dt>Trạng thái</dt><dd><StocktakeStatus record={record} /></dd></div>
                <div><dt>Khoá xuất nhập</dt><dd>{record.freeze ? 'Có' : 'Không'}</dd></div>
                <div><dt>Ngày tạo</dt><dd>{formatDateTime(record.createdAt)}</dd></div>
                {record.startedAt && <div><dt>Bắt đầu</dt><dd>{formatDateTime(record.startedAt)}</dd></div>}
                {record.submittedAt && <div><dt>Đã gửi</dt><dd>{formatDateTime(record.submittedAt)}</dd></div>}
                {record.completedAt && <div><dt>Hoàn tất</dt><dd>{formatDateTime(record.completedAt)}</dd></div>}
                {record.note && <div><dt>Ghi chú</dt><dd className="admin-error">{record.note}</dd></div>}
                {record.status === 'COMPLETED' && record.adjustmentDocumentId && <div><dt>Chứng từ điều chỉnh</dt>
                    <dd><Link to={`/inventory/documents/${record.adjustmentDocumentId}`}>Xem chứng từ điều chỉnh</Link></dd></div>}
            </dl>
        </div></div>
        <section className="card">
            <h2 className="card-header h6">Dòng kiểm kho</h2>
            {record.status !== 'DRAFT' && <div className="card-body">
                <div className="admin-field-grid">
                    <FormField label="Tìm SKU trong phiếu">
                        <input className="form-control" type="search" value={search} placeholder="Sản phẩm, biến thể hoặc lô"
                            onChange={(event) => setSearch(event.target.value)} />
                    </FormField>
                </div>
                {counting && <details className="admin-form-line mt-3 mb-0">
                    <summary>Thêm hàng ngoài danh sách</summary>
                    <div className="mt-3"><StocktakeProductPicker onAdd={addExtra} disabled={action.pending} countExtra /></div>
                </details>}
            </div>}
            <DataTable columns={columns} rows={visibleLines} rowKey={lineKey}
                empty={record.status === 'DRAFT' ? 'Danh sách đếm được tạo khi bắt đầu kiểm kho.' : 'Không có dòng kiểm kho phù hợp.'} />
            {counting && <div className="card-footer admin-form-actions">
                <button className="btn btn-outline-secondary" type="button" disabled={action.pending || (!Object.keys(counts).length && !extras.length)}
                    onClick={() => saveCounts(false)}>Lưu nháp</button>
                <button className="btn btn-primary" type="button" disabled={action.pending} onClick={() => saveCounts(true)}>
                    {action.pending ? 'Đang xử lý…' : 'Gửi'}
                </button>
            </div>}
        </section>
        {action.error && !Object.keys(counts).length && !extras.length &&
            <button className="btn btn-link mt-2" type="button" onClick={onReload}>Tải lại phiếu</button>}
        {decision && <StocktakeDecision cancel={decision === 'cancel'} record={record} onClose={() => setDecision('')}
            onSaved={(updated) => { setRecord(updated); setDecision(''); setNotice(''); setCounts({}); setExtras([]); action.setError(''); }} />}
    </>;
}

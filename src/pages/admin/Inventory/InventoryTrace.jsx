import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmDialog, DataTable, FormField, PageHeader, RequestState, StatusBadge } from '../../../components/admin/AdminUI';
import { inventoryApi } from '../../../services/inventory';
import { buildOrderCode, parseOrderCode } from '../../../utils/orderCode';
import { hasPermission } from '../../../utils/permission';
import { SelectField } from './InventoryFields';
import { formatCalendarDate, formatCost, formatDateTime, formatQty } from './inventoryFormData';
import { useDocumentKey, useInventoryAction, useInventoryQuery } from './inventoryHooks';

const batchLabels = { ACTIVE: 'Đang hoạt động', QUARANTINE: 'Cách ly', RECALLED: 'Thu hồi' };
const batchTone = { ACTIVE: 'positive', QUARANTINE: 'warning', RECALLED: 'negative' };
const actions = { QUARANTINE: 'Cách ly', RECALLED: 'Thu hồi', ACTIVE: 'Mở lại' };
const availableActions = { ACTIVE: ['QUARANTINE', 'RECALLED'], QUARANTINE: ['ACTIVE', 'RECALLED'], RECALLED: ['QUARANTINE'] };
const orderModes = { auto: 'Tự nhận dạng mã đơn', batch: 'Số lô hoặc sản phẩm', order: 'Mã đơn hàng' };
const batchUrl = (id) => `/inventory/trace?batch=${encodeURIComponent(id)}`;

function BatchStatus({ batch }) {
    return <StatusBadge tone={batchTone[batch.status]}>{batch.statusLabel || batchLabels[batch.status] || batch.status}</StatusBadge>;
}

const searchColumns = [
    { key: 'batchNumber', label: 'Số lô', render: (row) => <Link className="fw-semibold" to={batchUrl(row.id)}>{row.batchNumber}</Link> },
    { key: 'productName', label: 'Sản phẩm' }, { key: 'detailName', label: 'Biến thể' },
    { key: 'expiresOn', label: 'Hạn sử dụng', render: (row) => formatCalendarDate(row.expiresOn) },
    { key: 'status', label: 'Trạng thái', render: (row) => <BatchStatus batch={row} /> },
    { key: 'onHand', label: 'Tồn kho', render: (row) => formatQty(row.onHand) },
];

export default function InventoryTrace() {
    const [params, setParams] = useSearchParams();
    const orderId = parseOrderCode(params.get('order') ?? '');
    const batchId = params.get('batch');
    const term = params.get('q')?.trim();
    const [mode, setMode] = useState(orderId ? 'order' : 'auto');
    const [input, setInput] = useState(orderId ? buildOrderCode(orderId) : term ?? '');
    const [searchError, setSearchError] = useState('');
    const load = useCallback((signal) => inventoryApi.searchBatches(term, signal), [term]);
    const matches = useInventoryQuery(load, term || null);

    const search = (event) => {
        event.preventDefault();
        const value = input.trim();
        if (!value) return setSearchError('Hãy nhập số lô, tên sản phẩm hoặc mã đơn.');
        const id = parseOrderCode(value);
        if (mode === 'order' || (mode === 'auto' && /^(?:DH|#)\d+$/i.test(value))) {
            if (!id) return setSearchError('Nhập mã đơn dạng DH0001 hoặc ID đơn dạng số.');
            setMode('order');
            setParams({ order: String(id) });
        } else {
            if (term === value && !batchId && !orderId) matches.retry();
            setParams({ q: value });
        }
        setSearchError('');
    };

    return <section className="admin-page">
        <PageHeader title="Truy xuất lô" />
        <form className="card mb-3" onSubmit={search}>
            <div className="card-body">
                <div className="admin-picker">
                    <div className="admin-field-grid">
                        <SelectField label="Tìm theo" options={orderModes} value={mode}
                            onChange={(event) => { setMode(event.target.value); setSearchError(''); }} />
                        <FormField label={mode === 'order' ? 'Mã đơn hàng' : mode === 'batch' ? 'Số lô hoặc tên sản phẩm' : 'Số lô, tên sản phẩm hoặc mã đơn'}>
                            <input className="form-control" type="search" value={input} required
                                placeholder={mode === 'order' ? 'Ví dụ DH0001' : 'Nhập từ khoá'}
                                onChange={(event) => { setInput(event.target.value); setSearchError(''); }} />
                        </FormField>
                    </div>
                    <button className="btn btn-primary" type="submit"><i className="bi bi-search me-2" aria-hidden="true" />Tra cứu</button>
                </div>
                {searchError && <div className="mt-3"><RequestState error={searchError} /></div>}
            </div>
        </form>
        <RequestState {...matches} />
        {matches.data && <section className="card">
            <h2 className="card-header h6">Kết quả tìm lô</h2>
            <DataTable columns={searchColumns} rows={matches.data} rowKey={(row) => row.id} empty="Không tìm thấy lô phù hợp." />
        </section>}
        {batchId && <BatchTrace key={batchId} id={batchId} />}
        {orderId && <OrderTrace key={orderId} id={orderId} />}
    </section>;
}

function ChangeBatchStatus({ batch, status, onClose, onSaved }) {
    const action = useInventoryAction();
    const documentKey = useDocumentKey();
    const [reason, setReason] = useState('');
    const change = async () => {
        let trace;
        const saved = await action.run(async () => {
            ({ data: trace } = await inventoryApi.setBatchStatus(batch.id, {
                status, version: batch.version, ...(reason.trim() && { reason: reason.trim() }),
            }, documentKey.key));
        });
        if (saved) { documentKey.renew(); onSaved(trace); }
    };
    return <ConfirmDialog title={`${actions[status]} lô`} confirmLabel={actions[status]} onClose={onClose} onConfirm={change} {...action}>
        <p>{status === 'ACTIVE'
            ? <>Xác nhận mở lại lô <strong>{batch.batchNumber}</strong> để hệ thống có thể xuất lô khi đủ điều kiện?</>
            : <>Xác nhận {actions[status].toLowerCase()} lô <strong>{batch.batchNumber}</strong>? Lô sẽ bị chặn xuất bán.</>}</p>
        <FormField label="Lý do"><textarea className="form-control" rows={2} maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} /></FormField>
    </ConfirmDialog>;
}

const balanceColumns = [
    { key: 'warehouseName', label: 'Kho' },
    { key: 'onHand', label: 'Tồn tại kho', render: (row) => formatQty(row.onHand) },
];
const timelineColumns = [
    { key: 'occurredAt', label: 'Thời gian', render: (row) => formatDateTime(row.occurredAt) },
    { key: 'documentNo', label: 'Chứng từ', render: (row) => row.documentId
        ? <Link to={`/inventory/documents/${row.documentId}`}>{row.documentNo || 'Xem chứng từ'}</Link> : row.documentNo || '—' },
    { key: 'documentType', label: 'Loại', render: (row) => row.typeLabel || row.documentType },
    { key: 'warehouseName', label: 'Kho' },
    { key: 'quantity', label: 'Biến động', render: (row) => `${Number(row.quantity) > 0 ? '+' : ''}${formatQty(row.quantity)}` },
    { key: 'onHandAfter', label: 'Tồn sau', render: (row) => formatQty(row.onHandAfter) },
];
const shipmentColumns = [
    { key: 'orderCode', label: 'Mã đơn', render: (row) => <Link to={`/inventory/trace?order=${row.orderId}`}>{row.orderCode || buildOrderCode(row.orderId)}</Link> },
    { key: 'customerName', label: 'Khách hàng' }, { key: 'phone', label: 'Điện thoại' },
    { key: 'quantity', label: 'Số lượng', render: (row) => formatQty(row.quantity) },
    { key: 'status', label: 'Trạng thái' },
    { key: 'shippedAt', label: 'Ngày xuất', render: (row) => formatDateTime(row.shippedAt) },
];

function BatchTrace({ id }) {
    const load = useCallback((signal) => inventoryApi.batchTrace(id, signal), [id]);
    const query = useInventoryQuery(load, id);
    const [updated, setUpdated] = useState(null);
    const [confirm, setConfirm] = useState('');
    const trace = updated ?? query.data;
    if (!trace) return <RequestState {...query} />;
    const { batch, source, balances, timeline, orders } = trace;
    const canRecall = hasPermission(['inventory.recall']);
    const refresh = () => { setUpdated(null); query.retry(); };

    return <>
        <section className="card mb-3">
            <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
                <h2 className="h5 mb-0">Lô {batch.batchNumber}</h2>
                <div className="admin-page-actions">
                    {canRecall && (availableActions[batch.status] ?? []).map((status) =>
                        <button key={status} className={`btn btn-sm btn-outline-${status === 'ACTIVE' ? 'primary' : 'danger'}`}
                            type="button" onClick={() => setConfirm(status)}>{actions[status]}</button>)}
                    <button className="btn btn-sm btn-outline-secondary" type="button" onClick={refresh}>Tải lại</button>
                </div>
            </div>
            <div className="card-body">
                <dl className="admin-facts">
                    <div><dt>Sản phẩm</dt><dd>{[batch.productName, batch.detailName].filter(Boolean).join(' · ') || `#${batch.productDetailId}`}</dd></div>
                    <div><dt>Trạng thái</dt><dd className="d-flex flex-wrap gap-2"><BatchStatus batch={batch} />{batch.expired && <StatusBadge tone="negative">Hết hạn</StatusBadge>}</dd></div>
                    <div><dt>Ngày sản xuất</dt><dd>{formatCalendarDate(batch.manufacturedOn)}</dd></div>
                    <div><dt>Hạn sử dụng</dt><dd>{formatCalendarDate(batch.expiresOn)}</dd></div>
                    <div><dt>Nhà cung cấp</dt><dd>{source?.supplierName ?? '—'}</dd></div>
                    <div><dt>Phiếu nhập</dt><dd>{source?.receiptCode ?? '—'}</dd></div>
                    <div><dt>Ngày nhập</dt><dd>{formatDateTime(source?.receivedAt ?? batch.firstReceivedAt)}</dd></div>
                    <div><dt>Số lượng nhập</dt><dd>{formatQty(source?.quantity)}</dd></div>
                    <div><dt>Giá vốn</dt><dd>{formatCost(source?.unitCost)}</dd></div>
                </dl>
            </div>
        </section>
        <section className="card mb-3">
            <h2 className="card-header h6">Tồn theo kho</h2>
            <DataTable columns={balanceColumns} rows={balances} rowKey={(row, index) => row.warehouseId ?? index} empty="Chưa có tồn theo kho." />
        </section>
        <section className="card mb-3">
            <h2 className="card-header h6">Lịch sử di chuyển</h2>
            <DataTable columns={timelineColumns} rows={timeline} rowKey={(_, index) => index} empty="Chưa có biến động." />
        </section>
        <section className="card">
            <h2 className="card-header h6">Đơn hàng đã nhận lô</h2>
            <DataTable columns={shipmentColumns} rows={orders} rowKey={(row, index) => `${row.orderId}-${index}`} empty="Chưa có đơn hàng đã nhận lô." />
        </section>
        {confirm && <ChangeBatchStatus batch={batch} status={confirm} onClose={() => setConfirm('')} onSaved={(result) => {
            setUpdated(result); setConfirm('');
        }} />}
    </>;
}

const orderBatchColumns = [
    { key: 'batchNumber', label: 'Lô', render: (row) => row.batchId ? <Link to={batchUrl(row.batchId)}>{row.batchNumber || 'Xem lô'}</Link> : row.batchNumber || '—' },
    { key: 'warehouseName', label: 'Kho' },
    { key: 'quantity', label: 'Số lượng xuất', render: (row) => formatQty(row.quantity) },
    { key: 'receiptCode', label: 'Phiếu nhập' }, { key: 'supplierName', label: 'Nhà cung cấp' },
    { key: 'receivedAt', label: 'Ngày nhập', render: (row) => formatDateTime(row.receivedAt) },
];

function OrderTrace({ id }) {
    const load = useCallback((signal) => inventoryApi.orderTrace(id, signal), [id]);
    const query = useInventoryQuery(load, id);
    if (!query.data) return <RequestState {...query} />;
    const { order, items } = query.data;
    return <>
        <section className="card mb-3">
            <h2 className="card-header h5">Đơn {order.orderCode || buildOrderCode(order.orderId)}</h2>
            <div className="card-body">
                <dl className="admin-facts">
                    <div><dt>Khách hàng</dt><dd>{order.customerName ?? '—'}</dd></div>
                    <div><dt>Điện thoại</dt><dd>{order.phone ?? '—'}</dd></div>
                    <div><dt>Trạng thái</dt><dd>{order.status}</dd></div>
                    <div><dt>Ngày tạo</dt><dd>{formatDateTime(order.createdAt)}</dd></div>
                </dl>
            </div>
        </section>
        {!items.length && <div className="admin-empty">Đơn chưa có sản phẩm để truy xuất.</div>}
        {items.map((item, index) => <section className="card mb-3" key={`${item.productDetailId}-${index}`}>
            <h2 className="card-header h6">{[item.productName || `SKU #${item.productDetailId}`, item.detailName].filter(Boolean).join(' · ')} · SL {formatQty(item.quantity)}</h2>
            <DataTable columns={orderBatchColumns} rows={item.batches} rowKey={(row, i) => `${row.batchId}-${i}`} empty="Chưa có lô đã xuất cho dòng này." />
        </section>)}
    </>;
}

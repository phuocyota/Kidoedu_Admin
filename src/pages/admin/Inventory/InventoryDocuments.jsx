import { useCallback, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ConfirmDialog, DataTable, FormField, PageHeader, Pagination, RequestState, SearchField, StatusBadge, Toolbar } from '../../../components/admin/AdminUI';
import { inventoryApi } from '../../../services/inventory';
import { hasPermission } from '../../../utils/permission';
import { SelectField, WarehouseField } from './InventoryFields';
import { documentTypes, formatCost, adjustmentReasons, formatDateTime, formatQty } from './inventoryFormData';
import { useCursorPagination, useDocumentKey, useInventoryAction, useInventoryQuery } from './inventoryHooks';

const reversalReasons = { WRONG_ENTRY: 'Sai thông tin chứng từ', CANCEL: 'Huỷ nghiệp vụ', OTHER: 'Khác' };
const documentUrl = (id) => `/inventory/documents/${id}`;

function DocumentStatus({ status }) {
    const reversed = status === 'REVERSED';
    return <StatusBadge tone={reversed ? 'neutral' : 'positive'}>{reversed ? 'Đã đảo' : 'Đã ghi sổ'}</StatusBadge>;
}

const listColumns = [
    { key: 'occurredAt', label: 'Ngày hạch toán', render: (row) => formatDateTime(row.occurredAt) },
    { key: 'documentNo', label: 'Số chứng từ', render: (row) => <>
        <Link className="fw-semibold text-nowrap" to={documentUrl(row.id)}>{row.code || row.documentNo}</Link>
        {row.code && <div className="small text-muted text-nowrap">{row.documentNo}</div>}
    </> },
    { key: 'note', label: 'Diễn giải', render: (row) => row.description ?? row.note ?? '—' },
    { key: 'type', label: 'Loại chứng từ', render: (row) => row.typeLabel || documentTypes[row.type] || row.type },
    { key: 'warehouseName', label: 'Kho', render: (row) => [row.warehouseName, row.targetWarehouseName].filter(Boolean).join(' → ') || '—' },
    { key: 'status', label: 'Trạng thái', render: (row) => <DocumentStatus status={row.status} /> },
];

const rowId = (row) => row.id;

export function InventoryDocuments() {
    const [params] = useSearchParams();
    const [search, setSearch] = useState('');
    const [type, setType] = useState('');
    const [warehouseId, setWarehouseId] = useState(params.get('warehouseId') ?? '');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const pagination = useCursorPagination();
    const { cursor } = pagination;
    const invalidRange = from && to && from > to;
    const warehouses = useInventoryQuery(inventoryApi.getWarehouses, 'warehouses');
    const load = useCallback((signal) => inventoryApi.documents({
        type: type || undefined, warehouseId: Number(warehouseId) || undefined, from: from || undefined, to: to || undefined,
        cursor: cursor ?? undefined, limit: 20,
    }, signal), [type, warehouseId, from, to, cursor]);
    const records = useInventoryQuery(load, invalidRange ? null : JSON.stringify([type, warehouseId, from, to, cursor]));
    const filter = (setter) => (event) => { setter(event.target.value); pagination.reset(); };

    const term = search.trim().toLocaleLowerCase('vi-VN');
    const rows = (records.data?.data ?? []).filter((row) => !term
        || [row.code, row.documentNo, row.description, row.note].some((text) => text?.toLocaleLowerCase('vi-VN').includes(term)));

    return <section className="admin-page">
        <PageHeader title="Chứng từ kho" />
        <div className="card">
            <Toolbar more={<>
                <FormField label="Từ ngày"><input className="form-control" type="date" value={from} onChange={filter(setFrom)} /></FormField>
                <FormField label="Đến ngày"><input className="form-control" type="date" value={to} onChange={filter(setTo)} /></FormField>
            </>}>
                <SearchField label="Tìm chứng từ trên trang" placeholder="Tìm số chứng từ, diễn giải trên trang này"
                    value={search} onChange={(event) => setSearch(event.target.value)} />
                <SelectField label="Loại chứng từ" options={documentTypes} placeholder="Tất cả loại" value={type} onChange={filter(setType)} />
                <WarehouseField warehouses={warehouses.data} value={warehouseId} onChange={filter(setWarehouseId)} />
            </Toolbar>
            <RequestState error={warehouses.error} retry={warehouses.retry} />
            {invalidRange && <div className="alert alert-warning m-3" role="alert">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</div>}
            <RequestState {...records} />
            {records.data && <>
                <DataTable columns={listColumns} rows={rows} rowKey={rowId} empty="Không tìm thấy chứng từ phù hợp trên trang này." />
                <Pagination label="Phân trang chứng từ" page={pagination.page} count={rows.length} hasNext={Boolean(records.data.nextCursor)}
                    onPrevious={pagination.previous} onNext={() => pagination.next(records.data.nextCursor)} />
            </>}
        </div>
    </section>;
}

const lineColumns = [
    { key: 'lineNo', label: 'Dòng' },
    { key: 'productName', label: 'Sản phẩm', render: (row) => row.productName ?? `#${row.productDetailId}` },
    { key: 'detailName', label: 'Biến thể' }, { key: 'batchNumber', label: 'Số lô' },
    { key: 'direction', label: 'Hướng', render: (row) => ({ IN: 'Nhập', OUT: 'Xuất' }[row.direction] || '—') },
    { key: 'quantity', label: 'Số lượng', render: (row) => formatQty(row.quantity) },
    { key: 'unitCost', label: 'Đơn giá', render: (row) => formatCost(row.unitCost) },
];

const movementColumns = [
    { key: 'warehouseName', label: 'Kho' },
    { key: 'movementType', label: 'Biến động' },
    { key: 'productName', label: 'Sản phẩm', render: (row) => row.productName ?? `#${row.productDetailId}` },
    { key: 'batchNumber', label: 'Số lô' },
    { key: 'quantity', label: 'Số lượng', render: (row) => formatQty(row.quantity) },
    { key: 'onHandBefore', label: 'Tồn trước', render: (row) => formatQty(row.onHandBefore) },
    { key: 'onHandAfter', label: 'Tồn sau', render: (row) => formatQty(row.onHandAfter) },
];

function ReverseDocument({ document, onClose, onSaved }) {
    const [reasonCode, setReasonCode] = useState('');
    const [note, setNote] = useState('');
    const action = useInventoryAction();
    const documentKey = useDocumentKey();
    const reverse = async () => {
        if (reasonCode === 'OTHER' && !note.trim()) return action.setError('Hãy nhập ghi chú cho lý do khác.');
        let reversal;
        const saved = await action.run(async () => {
            ({ data: reversal } = await inventoryApi.reverse(document.id, { reasonCode, ...(note.trim() && { note: note.trim() }) }, documentKey.key));
        });
        if (saved) { documentKey.renew(); onSaved(reversal); }
    };

    return <ConfirmDialog title="Đảo chứng từ" confirmLabel="Đảo chứng từ" onClose={onClose} onConfirm={reverse} {...action}>
        <p>Đảo chứng từ <strong>{document.documentNo}</strong> sẽ ghi một chứng từ ngược để hoàn lại biến động kho.</p>
        <SelectField label="Lý do" placeholder="Chọn lý do" required options={reversalReasons}
            value={reasonCode} onChange={(event) => setReasonCode(event.target.value)} />
        <FormField label="Ghi chú" className="mt-2">
            <textarea className="form-control" rows={2} maxLength={2000} required={reasonCode === 'OTHER'} value={note} onChange={(event) => setNote(event.target.value)} />
        </FormField>
    </ConfirmDialog>;
}

export function InventoryDocumentDetail() {
    const { id } = useParams();
    return <DocumentDetail key={id} id={id} />;
}

function DocumentDetail({ id }) {
    const load = useCallback((signal) => inventoryApi.document(id, signal), [id]);
    const query = useInventoryQuery(load, id);
    const [confirm, setConfirm] = useState(false);
    const [reversal, setReversal] = useState(null);
    const record = query.data;
    const canReverse = record?.status === 'POSTED' && record.type !== 'REVERSAL'
        && !record.reversedBy && !reversal && hasPermission(['inventory.reverse']);

    return <section className="admin-page">
        <Link className="admin-back" to="/inventory/documents"><i className="bi bi-arrow-left" aria-hidden="true" /> Chứng từ kho</Link>
        <PageHeader title={record ? (record.code || record.documentNo) : 'Chi tiết chứng từ'} actions={canReverse &&
            <button type="button" className="btn btn-outline-danger" onClick={() => setConfirm(true)}>Đảo chứng từ</button>} />
        {reversal && <div className="alert alert-success" role="status">Đã đảo chứng từ. <Link to={documentUrl(reversal.id)}>{reversal.documentNo}</Link></div>}
        <RequestState {...query} />
        {record && <>
            <div className="card mb-3"><div className="card-body">
                <dl className="admin-facts">
                    <div><dt>Loại chứng từ</dt><dd>{record.typeLabel || documentTypes[record.type] || record.type}</dd></div>
                    <div><dt>Trạng thái</dt><dd><DocumentStatus status={record.status} /></dd></div>
                    <div><dt>Kho</dt><dd>{record.warehouseName || '—'}</dd></div>
                    {record.targetWarehouseName && <div><dt>Kho đích</dt><dd>{record.targetWarehouseName}</dd></div>}
                    <div><dt>Thời gian</dt><dd>{formatDateTime(record.occurredAt)}</dd></div>
                    {record.reasonCode && <div><dt>Lý do</dt><dd>{({ ...adjustmentReasons, ...reversalReasons })[record.reasonCode] || record.reasonCode}</dd></div>}
                    {record.code && <div><dt>Số chứng từ hệ thống kho</dt><dd>{record.documentNo}</dd></div>}
                    {(record.description ?? record.note) && <div><dt>Diễn giải</dt><dd className="admin-error">{record.description ?? record.note}</dd></div>}
                    {record.reversedBy && <div><dt>Chứng từ đảo</dt><dd><Link to={documentUrl(record.reversedBy.id)}>{record.reversedBy.documentNo}</Link></dd></div>}
                    {record.reversalOfDocumentId && <div><dt>Chứng từ gốc</dt><dd><Link to={documentUrl(record.reversalOfDocumentId)}>Xem chứng từ gốc</Link></dd></div>}
                </dl>
            </div></div>
            <section className="card mb-3">
                <h2 className="card-header h6">Dòng chứng từ</h2>
                <DataTable columns={lineColumns} rows={record.lines} rowKey={(row) => row.lineNo} />
            </section>
            <section className="card">
                <h2 className="card-header h6">Biến động tồn kho</h2>
                <DataTable columns={movementColumns} rows={record.movements} rowKey={(_, index) => index} />
            </section>
        </>}
        {confirm && record && <ReverseDocument document={record} onClose={() => setConfirm(false)} onSaved={(result) => {
            setConfirm(false); setReversal(result); query.retry();
        }} />}
    </section>;
}

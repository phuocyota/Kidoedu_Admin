import { useCallback, useId, useRef, useState } from 'react';
import { ArrowLeft, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { getAuthInfo } from '../../../utils/getAuthInfo';
import SupplierCreateModal from './SupplierCreateModal';
import { getInventoryStock, inventoryApi } from '../../../services/inventory';
import { FormField, FormSection, RequestState } from '../../../components/admin/AdminUI';
import { AvailableBatchStock, BatchField, SelectField, VariantPicker, WarehouseField } from './InventoryFields';
import { adjustmentReasons, describeDocument, documentForms, formatCost, formatDateTime, formatQty, issueTypes, receiptReasons, referenceTypes } from './inventoryFormData';
import { useLegacyInventory } from './InventoryPlatform';
import { useDocumentKey, useInventoryAction, useInventoryQuery } from './inventoryHooks';

const newRow = (id) => ({
    id, product: null, variantId: '', quantity: '1', unitCost: '',
    batchNumber: '', manufacturedOn: '', expiresOn: '', batchId: '', direction: 'IN',
});

const getVariant = (line) => line.product?.variants.find((variant) => Number(variant.variantId) === Number(line.variantId));
const selectedSupplier = (suppliers, supplier) => suppliers.some((item) => Number(item.supplierId) === Number(supplier?.supplierId))
    ? suppliers : supplier ? [...suppliers, supplier] : suppliers;

export default function InventoryModal({ warehouseId: initialWarehouse, kind, warehouses, onClose, onSaved, inline = false }) {
    const legacy = useLegacyInventory();
    const titleId = useId();
    const documentKey = useDocumentKey();
    const action = useInventoryAction();
    const [warehouseId, setWarehouseId] = useState(initialWarehouse || '');
    const [target, setTarget] = useState('');
    const [supplierId, setSupplierId] = useState('');
    const [newSupplier, setNewSupplier] = useState(null);
    const [showSupplier, setShowSupplier] = useState(false);
    const [issueType, setIssueType] = useState('ISSUE');
    const [reasonCode, setReasonCode] = useState(kind === 'receipt' ? 'PURCHASE' : '');
    const [referenceType, setReferenceType] = useState({ receipt: 'PURCHASE_ORDER', issue: 'ORDER' }[kind] ?? 'OTHER');
    const [referenceNo, setReferenceNo] = useState('');
    const [manualNote, setManualNote] = useState(null); // null = diễn giải tự sinh
    const [lines, setLines] = useState(() => [newRow(1)]);
    const nextId = useRef(2);
    const receipt = kind === 'receipt';
    const issue = kind === 'issue';
    const transfer = kind === 'transfer';
    const adjustment = kind === 'adjustment';
    const suppliers = useInventoryQuery(inventoryApi.getSuppliers, receipt ? 'suppliers' : null);
    const supplierList = selectedSupplier(Array.isArray(suppliers.data) ? suppliers.data : suppliers.data?.data ?? [], newSupplier);
    const numbered = receipt || issue || transfer;
    const loadNumber = useCallback((signal) => inventoryApi.nextNumber(kind, signal), [kind]);
    const nextNumber = useInventoryQuery(loadNumber, numbered && !legacy ? `next-${kind}` : null);
    const supplierName = supplierList.find((item) => Number(item.supplierId) === Number(supplierId))?.supplierName;
    const warehouseName = (id) => warehouses.find((row) => Number(row.warehouseId) === Number(id))?.warehouseName;
    const autoNote = numbered ? describeDocument(kind, {
        reasonCode: receipt ? reasonCode : issueType, supplierName, referenceType, referenceNo,
        fromName: warehouseName(warehouseId), toName: warehouseName(target),
    }) : '';
    const note = manualNote ?? autoNote;
    const setNote = setManualNote;
    const total = lines.reduce((sum, line) => sum + Number(line.quantity) * Number(line.unitCost), 0);

    const changeLine = (id, patch) => setLines((current) => current.map((line) => line.id === id ? { ...line, ...patch } : line));
    const changeWarehouse = (id) => {
        setWarehouseId(id);
        if (Number(id) === Number(target)) setTarget('');
        setLines((current) => current.map((line) => ({ ...line, batchId: '' })));
    };

    const save = async (event) => {
        event.preventDefault();
        if (!warehouseId) return action.setError('Hãy chọn kho.');
        if (transfer && (!target || Number(target) === Number(warehouseId))) return action.setError('Kho đích phải khác kho nguồn.');
        if (adjustment && !reasonCode) return action.setError('Hãy chọn lý do điều chỉnh.');
        if (receipt && reasonCode === 'PURCHASE' && !supplierId) return action.setError('Nhập hàng từ nhà cung cấp: hãy chọn nhà cung cấp.');
        if (receipt && reasonCode === 'CUSTOMER_RETURN' && (referenceType !== 'ORDER' || !referenceNo.trim())) {
            return action.setError('Nhập hàng khách trả lại: hãy nhập mã đơn hàng tham chiếu (VD: DH0012).');
        }
        if (lines.some((line) => !line.variantId || !Number.isSafeInteger(Number(line.quantity)) || Number(line.quantity) <= 0)) {
            return action.setError('Hãy chọn biến thể và nhập số lượng nguyên lớn hơn 0 cho từng dòng.');
        }
        if (receipt && lines.some((line) => line.unitCost === '' || !Number.isFinite(Number(line.unitCost)) || Number(line.unitCost) < 0)) {
            return action.setError('Hãy nhập đơn giá từ 0 trở lên cho từng dòng.');
        }
        if (!legacy && receipt && lines.some((line) => line.manufacturedOn && line.expiresOn && line.manufacturedOn > line.expiresOn)) {
            return action.setError('Hạn sử dụng phải từ ngày sản xuất trở đi.');
        }

        const payload = {
            ...(transfer ? { fromWarehouse: Number(warehouseId), toWarehouse: Number(target) } : { warehouseId: Number(warehouseId) }),
            ...(receipt && supplierId ? { supplierId: Number(supplierId) } : {}),
            ...(issue && !legacy ? { issueType } : {}),
            ...((adjustment || receipt) ? { reasonCode } : {}),
            ...(numbered && referenceNo.trim() ? { referenceType, referenceNo: referenceNo.trim() } : {}),
            ...(note.trim() ? { note: note.trim() } : {}),
            items: lines.map((line) => ({
                variantId: Number(line.variantId), quantity: Number(line.quantity),
                ...(receipt ? {
                    unitCost: Number(line.unitCost),
                    ...(!legacy && line.batchNumber.trim() ? { batchNumber: line.batchNumber.trim() } : {}),
                    ...(!legacy && line.manufacturedOn ? { manufacturedOn: line.manufacturedOn } : {}),
                    ...(!legacy && line.expiresOn ? { expiresOn: line.expiresOn } : {}),
                } : {}),
                ...(adjustment ? { direction: line.direction } : {}),
                ...(!legacy && (issue || (adjustment && line.direction === 'OUT')) && line.batchId ? { batchId: line.batchId } : {}),
            })),
        };

        let result;
        const saved = await action.run(async () => {
            ({ data: result } = await inventoryApi.create(kind, payload, documentKey.key));
        }, { items: lines.map((line) => ({ variantId: line.variantId, variantName: getVariant(line)?.variantName })), warehouses });
        if (saved) {
            documentKey.renew();
            nextNumber.retry?.();
            onSaved(result);
        }
    };

    const totalQty = lines.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0);
    const clearLines = () => {
        const id = nextId.current++;
        setLines([newRow(id)]);
    };
    const removeLine = (id) => setLines((current) => current.filter((item) => item.id !== id));
    const addLine = () => {
        const id = nextId.current++;
        setLines((current) => [...current, newRow(id)]);
    };
    const withBatch = !legacy && (issue || adjustment);
    const columns = [
        'Sản phẩm',
        ...(adjustment ? ['Hướng'] : []),
        'Số lượng',
        ...(receipt ? ['Đơn giá (₫)', 'Thành tiền'] : []),
        ...(withBatch ? ['Lô xuất'] : []),
        ...(transfer ? ['Tồn kho nguồn'] : []),
    ];

    const auth = getAuthInfo();
    const headingFields = <>
        {receipt && <SelectField label="Lý do nhập" options={receiptReasons} value={reasonCode}
            onChange={(event) => {
                setReasonCode(event.target.value);
                setReferenceType(event.target.value === 'CUSTOMER_RETURN' ? 'ORDER' : 'PURCHASE_ORDER');
            }} />}
        {issue && !legacy && <SelectField label="Loại xuất kho" options={issueTypes} value={issueType}
            onChange={(event) => setIssueType(event.target.value)} />}
        {adjustment && <SelectField label="Lý do điều chỉnh" options={adjustmentReasons} placeholder="Chọn lý do"
            value={reasonCode} onChange={(event) => setReasonCode(event.target.value)} required />}
    </>;
    const infoFields = <div className="admin-doc-fields">
        <div className="admin-doc-field-column">
            {receipt && reasonCode !== 'CUSTOMER_RETURN' && <div className="admin-field">
                <label htmlFor={`${titleId}-supplier`}>Nhà cung cấp{reasonCode === 'PURCHASE' && <span className="text-danger"> *</span>}</label>
                <div className="input-group">
                    <select id={`${titleId}-supplier`} className="form-select" value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
                        <option value="">Không chọn</option>
                        {supplierList.map((supplier) => <option key={supplier.supplierId} value={supplier.supplierId}>{supplier.supplierName}</option>)}
                    </select>
                    <button type="button" className="btn btn-outline-secondary" onClick={() => setShowSupplier(true)}>
                        <Plus size={16} /> Thêm mới
                    </button>
                </div>
                <RequestState loading={suppliers.loading} error={suppliers.error} retry={suppliers.retry} />
            </div>}
            {numbered ? <div className="admin-field">
                <div className="d-flex justify-content-between align-items-center">
                    <label htmlFor={`${titleId}-note`}>Diễn giải</label>
                    {manualNote == null
                        ? <span className="admin-status admin-status--info">Tự sinh</span>
                        : <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setManualNote(null)}>
                            <RefreshCw size={14} /> Tự sinh lại
                        </button>}
                </div>
                <textarea id={`${titleId}-note`} className="form-control" rows={2} maxLength={2000} value={note}
                    onChange={(event) => setNote(event.target.value)} />
            </div> : <FormField label="Ghi chú">
                <textarea className="form-control" rows={3} value={note} placeholder="Không bắt buộc"
                    onChange={(event) => setNote(event.target.value)} />
            </FormField>}
            {numbered && <div className="admin-field">
                <label htmlFor={`${titleId}-ref`}>Tham chiếu{receipt && reasonCode === 'CUSTOMER_RETURN' && <span className="text-danger"> *</span>}</label>
                <div className="input-group">
                    <select className="form-select admin-ref-type" aria-label="Loại tham chiếu" value={referenceType}
                        disabled={receipt && reasonCode === 'CUSTOMER_RETURN'}
                        onChange={(event) => setReferenceType(event.target.value)}>
                        {Object.entries(referenceTypes).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                    </select>
                    <input id={`${titleId}-ref`} className="form-control" value={referenceNo} maxLength={100}
                        placeholder={referenceType === 'ORDER' ? 'VD: DH0012' : 'Mã chứng từ'}
                        onChange={(event) => setReferenceNo(event.target.value)} />
                </div>
            </div>}
        </div>
        <div className="admin-doc-field-column">
            {numbered && <FormField label="Số phiếu">
                <input className="form-control admin-doc-number" readOnly
                    value={nextNumber.data?.code ?? (legacy || nextNumber.error ? 'Tự sinh khi lưu' : 'Đang lấy số…')} />
                <small className="text-muted fw-normal">Số dự kiến. Hệ thống cấp số chính thức khi lưu.</small>
            </FormField>}
            <FormField label="Ngày lập dự kiến">
                <input className="form-control" readOnly value={formatDateTime(new Date().toISOString())} />
            </FormField>
            {auth?.email && <FormField label="Người lập">
                <input className="form-control" readOnly value={auth.email} />
            </FormField>}
            <WarehouseField label={transfer ? 'Kho nguồn' : 'Kho'} warehouses={warehouses} value={warehouseId}
                onChange={(event) => changeWarehouse(event.target.value)} required />
            {transfer && <WarehouseField label="Kho đích" warehouses={warehouses.filter((row) => Number(row.warehouseId) !== Number(warehouseId))}
                value={target} onChange={(event) => setTarget(event.target.value)} required />}
        </div>
    </div>;

    const saveActions = <>
        {action.error && <RequestState error={action.error} />}
        <div className="admin-form-actions">
            <button type="button" className="btn btn-outline-secondary" disabled={action.pending} onClick={onClose}>Hủy</button>
            <button type="submit" className="btn btn-primary" disabled={action.pending}>
                {action.pending ? 'Đang lưu…' : 'Lưu phiếu'}
            </button>
        </div>
    </>;

    const lineList = <div className={`admin-lines admin-lines--${kind}${withBatch ? ' admin-lines--batch' : ''}`}>
        <div className="admin-line admin-line--head" aria-hidden="true">
            <span>#</span>{columns.map((name) => <span key={name}>{name}</span>)}<span />
        </div>
        {lines.map((line, index) => {
            const variant = getVariant(line);
            const lineTotal = Number(line.quantity) * Number(line.unitCost);
            const hasBatchInfo = Boolean(line.batchNumber || line.manufacturedOn || line.expiresOn);
            return <div className="admin-line" role="group" aria-label={`Dòng ${index + 1}`} key={line.id}>
                <span className="admin-line-no">{index + 1}</span>
                <div className="admin-line-product">
                    <VariantPicker compact product={line.product} variantId={line.variantId} warehouseId={warehouseId} disabled={action.pending}
                        onChange={(product, variantId) => changeLine(line.id, { product, variantId, batchId: '' })} />
                </div>
                {adjustment && <label className="admin-line-cell">
                    <span className="admin-line-label">Hướng</span>
                    <select className="form-select" aria-label="Hướng" value={line.direction}
                        onChange={(event) => changeLine(line.id, { direction: event.target.value, batchId: '' })}>
                        <option value="IN">Tăng</option><option value="OUT">Giảm</option>
                    </select>
                </label>}
                <label className="admin-line-cell">
                    <span className="admin-line-label">Số lượng</span>
                    <input className="form-control text-end" type="number" aria-label="Số lượng" min={1} step={1} required value={line.quantity}
                        onChange={(event) => changeLine(line.id, { quantity: event.target.value })} />
                </label>
                {receipt && <label className="admin-line-cell">
                    <span className="admin-line-label">Đơn giá (₫)</span>
                    <input className="form-control text-end" type="number" aria-label="Đơn giá (₫)" min={0} step="1000" required value={line.unitCost} placeholder="0"
                        onChange={(event) => changeLine(line.id, { unitCost: event.target.value })} />
                </label>}
                {receipt && <div className="admin-line-cell admin-line-amount">
                    <span className="admin-line-label">Thành tiền</span>
                    <strong>{Number.isFinite(lineTotal) ? formatCost(lineTotal) : '—'}</strong>
                </div>}
                {withBatch && <div className="admin-line-cell">
                    {(issue || line.direction === 'OUT')
                        ? <BatchField compact variantId={line.variantId} warehouseId={warehouseId}
                            value={line.batchId} onChange={(batchId) => changeLine(line.id, { batchId })} />
                        : <span className="text-muted small">Tạo lô mới</span>}
                </div>}
                {transfer && <div className="admin-line-cell small">
                    {variant && warehouseId
                        ? <AvailableBatchStock variantId={line.variantId} warehouseId={warehouseId}
                            onHand={getInventoryStock(variant, warehouseId)} trackingType={variant.trackingType} />
                        : <span className="text-muted">—</span>}
                </div>}
                <button type="button" className="btn btn-icon admin-line-remove" disabled={lines.length === 1}
                    aria-label={`Xóa dòng ${index + 1}`} title="Xóa dòng" onClick={() => removeLine(line.id)}>
                    <Trash2 size={17} />
                </button>
                {receipt && !legacy && <details className="admin-line-extra" open={hasBatchInfo || undefined}>
                    <summary>Số lô, NSX, HSD <span className="text-muted fw-normal">(tuỳ chọn)</span></summary>
                    <div className="admin-field-grid admin-field-grid--three">
                        <FormField label="Số lô">
                            <input className="form-control form-control-sm" value={line.batchNumber} placeholder="Tự cấp nếu để trống"
                                onChange={(event) => changeLine(line.id, { batchNumber: event.target.value })} />
                        </FormField>
                        <FormField label="Ngày sản xuất">
                            <input className="form-control form-control-sm" type="date" max={line.expiresOn || undefined} value={line.manufacturedOn}
                                onChange={(event) => changeLine(line.id, { manufacturedOn: event.target.value })} />
                        </FormField>
                        <FormField label="Hạn sử dụng">
                            <input className="form-control form-control-sm" type="date" min={line.manufacturedOn || undefined} value={line.expiresOn}
                                onChange={(event) => changeLine(line.id, { expiresOn: event.target.value })} />
                        </FormField>
                    </div>
                </details>}
            </div>;
        })}
        <div className="admin-line-totals">
            <strong>Tổng cộng</strong><span>{formatQty(totalQty)} đơn vị</span>
            {receipt && <strong>{formatCost(total)}</strong>}
        </div>
    </div>;

    const details = <FormSection title="Chi tiết" actions={<span className="text-muted small">{lines.length} dòng</span>}>
        {lineList}
        <div className="admin-page-actions mt-3">
            <button type="button" className="btn btn-outline-primary" onClick={addLine}><Plus size={16} /> Thêm dòng</button>
            <button type="button" className="btn btn-outline-danger" onClick={clearLines}>
                <Trash2 size={16} /> Xóa hết dòng
            </button>
        </div>
    </FormSection>;

    const Heading = inline ? 'h1' : 'h2';
    const form = <form className={inline ? 'card admin-doc-form' : 'modal-content admin-doc-form'}
        onSubmit={save} aria-labelledby={titleId}>
        <div className="admin-doc-header">
            <div className="admin-page-heading">
                <button type="button" className={inline ? 'btn btn-outline-secondary' : 'btn-close'}
                    aria-label={inline ? 'Quay lại danh sách chứng từ' : 'Đóng'} disabled={action.pending} onClick={onClose}>
                    {inline && <ArrowLeft size={18} />}
                </button>
                <div>
                    <span className="admin-eyebrow">Kho / {documentForms[kind].label}</span>
                    <Heading id={titleId}>{documentForms[kind].title}</Heading>
                </div>
            </div>
            <fieldset className="admin-doc-heading-fields" disabled={action.pending}>{headingFields}</fieldset>
        </div>
        <div className={inline ? 'card-body' : 'modal-body'}>
            <fieldset disabled={action.pending}>{infoFields}{details}</fieldset>
        </div>
        <div className={inline ? 'card-footer' : 'modal-footer d-block'}>{saveActions}</div>
    </form>;

    return <>
        {inline ? form : <div className="modal d-block admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby={titleId}>
            <div className="modal-dialog modal-lg modal-dialog-scrollable">{form}</div>
        </div>}
        {showSupplier && <SupplierCreateModal show onClose={() => setShowSupplier(false)} onSaved={(supplier) => {
            if (supplier?.supplierId) { setNewSupplier(supplier); setSupplierId(supplier.supplierId); }
            suppliers.retry();
        }} />}
    </>;
}

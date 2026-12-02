import { useId, useRef, useState } from 'react';
import SupplierCreateModal from './SupplierCreateModal';
import { getInventoryStock, inventoryApi } from '../../../services/inventory';
import { FormField, RequestState } from '../../../components/admin/AdminUI';
import { AvailableBatchStock, BatchField, SelectField, VariantPicker, WarehouseField } from './InventoryFields';
import { adjustmentReasons, documentForms, formatCost, issueTypes } from './inventoryFormData';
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
    const [reasonCode, setReasonCode] = useState('');
    const [note, setNote] = useState('');
    const [lines, setLines] = useState(() => [newRow(1)]);
    const nextId = useRef(2);
    const receipt = kind === 'receipt';
    const issue = kind === 'issue';
    const transfer = kind === 'transfer';
    const adjustment = kind === 'adjustment';
    const suppliers = useInventoryQuery(inventoryApi.getSuppliers, receipt ? 'suppliers' : null);
    const supplierList = selectedSupplier(Array.isArray(suppliers.data) ? suppliers.data : suppliers.data?.data ?? [], newSupplier);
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
            ...(adjustment ? { reasonCode } : {}),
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
            onSaved(result);
        }
    };

    const form = <form className={inline ? 'card' : 'modal-content'} onSubmit={save} aria-labelledby={titleId}>
        <div className={inline ? 'visually-hidden' : 'modal-header'}>
            <h2 className="modal-title fs-5" id={titleId}>{documentForms[kind].title}</h2>
            {!inline && <button type="button" className="btn-close" aria-label="Đóng" disabled={action.pending} onClick={onClose} />}
        </div>
        <div className={inline ? 'card-body admin-form-body' : 'modal-body'}>
            <fieldset disabled={action.pending}>
                <div className="admin-field-grid mb-3">
                    <WarehouseField label={transfer ? 'Kho nguồn' : 'Kho'} warehouses={warehouses} value={warehouseId}
                        onChange={(event) => changeWarehouse(event.target.value)} required />
                    {transfer && <WarehouseField label="Kho đích" warehouses={warehouses.filter((row) => Number(row.warehouseId) !== Number(warehouseId))}
                        value={target} onChange={(event) => setTarget(event.target.value)} required />}
                    {issue && !legacy && <SelectField label="Loại xuất kho" options={issueTypes} value={issueType} onChange={(event) => setIssueType(event.target.value)} />}
                    {adjustment && <SelectField label="Lý do điều chỉnh" options={adjustmentReasons} placeholder="Chọn lý do"
                        value={reasonCode} onChange={(event) => setReasonCode(event.target.value)} required />}
                    {receipt && <div>
                        <div className="admin-picker">
                            <FormField label="Nhà cung cấp">
                                <select className="form-select" value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
                                    <option value="">Không chọn</option>
                                    {supplierList.map((supplier) => <option key={supplier.supplierId} value={supplier.supplierId}>{supplier.supplierName}</option>)}
                                </select>
                            </FormField>
                            <button type="button" className="btn btn-outline-primary" onClick={() => setShowSupplier(true)}>Thêm nhà cung cấp</button>
                        </div>
                        <RequestState loading={suppliers.loading} error={suppliers.error} retry={suppliers.retry} />
                    </div>}
                </div>
                <FormField label="Ghi chú" className="mb-3">
                    <textarea className="form-control" rows={2} value={note} onChange={(event) => setNote(event.target.value)} />
                </FormField>
                {lines.map((line, index) => {
                    const variant = getVariant(line);
                    return <fieldset className="admin-form-line" key={line.id}>
                        <legend>Sản phẩm {index + 1}</legend>
                        <VariantPicker product={line.product} variantId={line.variantId} warehouseId={warehouseId} disabled={action.pending}
                            onChange={(product, variantId) => changeLine(line.id, { product, variantId, batchId: '' })} />
                        <div className="admin-field-grid mt-2">
                            {adjustment && <SelectField label="Hướng điều chỉnh" options={{ IN: 'Tăng', OUT: 'Giảm' }} value={line.direction}
                                onChange={(event) => changeLine(line.id, { direction: event.target.value, batchId: '' })} />}
                            <FormField label="Số lượng">
                                <input className="form-control" type="number" min={1} step={1} required value={line.quantity}
                                    onChange={(event) => changeLine(line.id, { quantity: event.target.value })} />
                            </FormField>
                            {transfer && variant && warehouseId && <AvailableBatchStock variantId={line.variantId} warehouseId={warehouseId}
                                onHand={getInventoryStock(variant, warehouseId)} trackingType={variant.trackingType} />}
                            {receipt && <FormField label="Đơn giá (₫)">
                                <input className="form-control" type="number" min={0} step="0.01" required value={line.unitCost}
                                    onChange={(event) => changeLine(line.id, { unitCost: event.target.value })} />
                            </FormField>}
                            {!legacy && (issue || (adjustment && line.direction === 'OUT')) && <BatchField variantId={line.variantId} warehouseId={warehouseId}
                                value={line.batchId} onChange={(batchId) => changeLine(line.id, { batchId })} />}
                        </div>
                        {receipt && !legacy && <div className="admin-field-grid admin-field-grid--three mt-2">
                            <FormField label="Số lô">
                                <input className="form-control" value={line.batchNumber} placeholder="Tự cấp nếu để trống"
                                    onChange={(event) => changeLine(line.id, { batchNumber: event.target.value })} />
                            </FormField>
                            <FormField label="Ngày sản xuất">
                                <input className="form-control" type="date" max={line.expiresOn || undefined} value={line.manufacturedOn}
                                    onChange={(event) => changeLine(line.id, { manufacturedOn: event.target.value })} />
                            </FormField>
                            <FormField label="Hạn sử dụng">
                                <input className="form-control" type="date" min={line.manufacturedOn || undefined} value={line.expiresOn}
                                    onChange={(event) => changeLine(line.id, { expiresOn: event.target.value })} />
                            </FormField>
                        </div>}
                        {lines.length > 1 && <button className="btn btn-outline-danger btn-sm mt-3" type="button" aria-label={`Xóa dòng ${index + 1}`}
                            onClick={() => setLines((current) => current.filter((item) => item.id !== line.id))}>Xóa dòng</button>}
                    </fieldset>;
                })}
                <button type="button" className="btn btn-outline-primary" onClick={() => {
                    const id = nextId.current++;
                    setLines((current) => [...current, newRow(id)]);
                }}><i className="bi bi-plus-lg me-2" aria-hidden="true" />Thêm dòng</button>
            </fieldset>
            {action.error && <div className="mt-3"><RequestState error={action.error} /></div>}
            {receipt && <p className="text-end fw-bold mt-3 mb-0">Tổng tiền {formatCost(total)}</p>}
        </div>
        <div className={inline ? 'card-footer admin-form-actions' : 'modal-footer'}>
            {!inline && <button type="button" className="btn btn-outline-secondary" disabled={action.pending} onClick={onClose}>Huỷ</button>}
            <button type="submit" className="btn btn-primary" disabled={action.pending}>{action.pending ? 'Đang lưu…' : 'Lưu phiếu'}</button>
        </div>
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

import { useEffect, useId, useRef, useState } from 'react';
import AsyncSelect from 'react-select/async';
import SupplierCreateModal from './SupplierCreateModal';
import { getInventoryStock, inventoryApi } from '../../../services/inventory';
import { createIdempotencyKey, parseInventoryError } from '../../../utils/inventoryHelpers';

const newRow = () => ({ product: null, variantId: '', quantity: '1', unitCost: '' });
export default function InventoryModal({ warehouseId: initialWarehouse, kind, warehouses, onClose, onSaved }) {
    const titleId = useId();
    const [idempotencyKey, setIdempotencyKey] = useState(createIdempotencyKey);
    const [warehouseId, setWarehouseId] = useState(initialWarehouse || '');
    const [supplierId, setSupplierId] = useState('');
    const [suppliers, setSuppliers] = useState([]);
    const [supplierVersion, setSupplierVersion] = useState(0);
    const [supplierError, setSupplierError] = useState('');
    const [showSupplier, setShowSupplier] = useState(false);
    const [note, setNote] = useState('');
    const [lines, setLines] = useState([{ ...newRow(), id: 1 }]);
    const nextId = useRef(2);
    const saving = useRef(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const issue = kind === 'issue';
    const total = lines.reduce((sum, line) => sum + Number(line.quantity) * Number(line.unitCost), 0);

    useEffect(() => {
        if (issue) return undefined;
        const controller = new AbortController();
        setSupplierError('');
        inventoryApi.getSuppliers(controller.signal).then(({ data }) => {
            setSuppliers(Array.isArray(data) ? data : data?.data ?? []);
        }).catch(() => {
            if (!controller.signal.aborted) setSupplierError('Không tải được nhà cung cấp.');
        });
        return () => controller.abort();
    }, [issue, supplierVersion]);

    const findProducts = async (input) => {
        try {
            const { data } = await inventoryApi.getProducts(input.trim());
            return (data?.data ?? []).map((product) => ({
                value: product.productId, label: product.productName, variants: product.variants ?? [],
            }));
        } catch {
            setError('Không tải được sản phẩm. Hãy thử tìm lại.');
            return [];
        }
    };

    const changeLine = (id, patch) => setLines((current) => current.map((line) => line.id === id ? { ...line, ...patch } : line));

    const save = async (event) => {
        event.preventDefault();
        if (saving.current) return;
        setError('');
        if (!warehouseId) return setError('Hãy chọn kho.');
        if (lines.some((line) => !line.variantId || !Number.isInteger(Number(line.quantity)) || Number(line.quantity) <= 0)) {
            return setError('Hãy chọn biến thể và nhập số lượng nguyên lớn hơn 0 cho từng dòng.');
        }
        if (!issue && lines.some((line) => line.unitCost === '' || !Number.isFinite(Number(line.unitCost)) || Number(line.unitCost) < 0)) {
            return setError('Hãy nhập đơn giá từ 0 trở lên cho từng dòng.');
        }
        saving.current = true;
        setPending(true);
        try {
            await inventoryApi.create(kind, {
                warehouseId: Number(warehouseId),
                ...(!issue && supplierId ? { supplierId: Number(supplierId) } : {}),
                ...(note.trim() ? { note: note.trim() } : {}),
                items: lines.map((line) => ({
                    variantId: Number(line.variantId), quantity: Number(line.quantity),
                    ...(!issue ? { unitCost: Number(line.unitCost) } : {}),
                })),
            }, idempotencyKey);
            setIdempotencyKey(createIdempotencyKey());
            onSaved();
        } catch (requestError) {
            setError(parseInventoryError(requestError, lines.map((line) => ({
                variantId: line.variantId,
                variantName: line.product?.variants.find((variant) => Number(variant.variantId) === Number(line.variantId))?.variantName,
            })), 'Không thể lưu phiếu. Vui lòng thử lại.'));
        } finally {
            saving.current = false;
            setPending(false);
        }
    };

    return (
        <>
            <div className="modal d-block" role="dialog" aria-modal="true" aria-labelledby={titleId}
                style={{ backgroundColor: 'rgb(0 0 0 / 45%)' }}>
                <div className="modal-dialog modal-lg modal-dialog-scrollable">
                    <form className="modal-content" onSubmit={save}>
                        <div className="modal-header">
                            <h2 className="modal-title fs-5" id={titleId}>{issue ? 'Tạo phiếu xuất kho' : 'Tạo phiếu nhập kho'}</h2>
                            <button type="button" className="btn-close" aria-label="Đóng" disabled={pending} onClick={onClose} />
                        </div>
                        <div className="modal-body">
                            <fieldset disabled={pending}>
                                <label className="form-label d-block">
                                    Kho
                                    <select aria-label="Kho" className="form-select mt-1" value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)} required>
                                        <option value="">Chọn kho</option>
                                        {warehouses.map((warehouse) => <option key={warehouse.warehouseId} value={warehouse.warehouseId}>{warehouse.warehouseName}</option>)}
                                    </select>
                                </label>
                                {!issue && (
                                    <div className="mb-3">
                                        <label htmlFor={`${titleId}-supplier`} className="form-label">Nhà cung cấp</label>
                                        <div className="d-flex gap-2">
                                            <select id={`${titleId}-supplier`} className="form-select" value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
                                                <option value="">Không chọn</option>
                                                {suppliers.map((supplier) => <option key={supplier.supplierId} value={supplier.supplierId}>{supplier.supplierName}</option>)}
                                            </select>
                                            <button type="button" className="btn btn-outline-primary text-nowrap" onClick={() => setShowSupplier(true)}>Thêm nhà cung cấp</button>
                                        </div>
                                        {supplierError && <div className="text-danger small mt-1">{supplierError} <button type="button" className="btn btn-link p-0" onClick={() => setSupplierVersion((version) => version + 1)}>Thử lại</button></div>}
                                    </div>
                                )}
                                <label className="form-label d-block mb-3">
                                    Ghi chú
                                    <textarea className="form-control mt-1" rows={2} value={note} onChange={(event) => setNote(event.target.value)} />
                                </label>
                                {lines.map((line, index) => (
                                    <fieldset className="border rounded p-3 mb-3" key={line.id}>
                                        <legend className="float-none w-auto px-1 fs-6">Sản phẩm {index + 1}</legend>
                                        <div className="row g-2">
                                            <div className="col-12 col-md-6">
                                                <label htmlFor={`${titleId}-product-${line.id}`} className="form-label">Sản phẩm</label>
                                                <AsyncSelect inputId={`${titleId}-product-${line.id}`} defaultOptions cacheOptions loadOptions={findProducts}
                                                    value={line.product} onChange={(product) => changeLine(line.id, { product, variantId: '' })}
                                                    placeholder="Tìm sản phẩm…" loadingMessage={() => 'Đang tải…'} noOptionsMessage={() => 'Không tìm thấy sản phẩm'} isDisabled={pending} />
                                            </div>
                                            <div className="col-12 col-md-6">
                                                <label className="form-label d-block">Biến thể
                                                    <select aria-label={`Biến thể dòng ${index + 1}`} className="form-select mt-2" value={line.variantId}
                                                        onChange={(event) => changeLine(line.id, { variantId: event.target.value })} disabled={!line.product} required>
                                                        <option value="">Chọn biến thể</option>
                                                        {line.product?.variants.map((variant) => {
                                                            const stock = getInventoryStock(variant, warehouseId);
                                                            return <option key={variant.variantId} value={variant.variantId}>{variant.variantName}{stock === null ? '' : ` · Tồn ${stock}`}</option>;
                                                        })}
                                                    </select>
                                                </label>
                                            </div>
                                            <div className="col">
                                                <label className="form-label d-block">Số lượng
                                                    <input className="form-control mt-1" type="number" min={1} step={1} required value={line.quantity}
                                                        onChange={(event) => changeLine(line.id, { quantity: event.target.value })} />
                                                </label>
                                            </div>
                                            {!issue && <div className="col">
                                                <label className="form-label d-block">Đơn giá (₫)
                                                    <input className="form-control mt-1" type="number" min={0} step="0.01" required value={line.unitCost}
                                                        onChange={(event) => changeLine(line.id, { unitCost: event.target.value })} />
                                                </label>
                                            </div>}
                                            {lines.length > 1 && <div className="col-auto align-self-center">
                                                <button className="btn btn-outline-danger" type="button" aria-label={`Xóa dòng ${index + 1}`}
                                                    onClick={() => setLines((current) => current.filter((item) => item.id !== line.id))}>Xóa dòng</button>
                                            </div>}
                                        </div>
                                    </fieldset>
                                ))}
                                <button type="button" className="btn btn-outline-primary" onClick={() => {
                                    const id = nextId.current++;
                                    setLines((current) => [...current, { ...newRow(), id }]);
                                }}>Thêm dòng</button>
                            </fieldset>
                            {error && <p className="alert alert-danger mt-3 mb-0" role="alert" style={{ whiteSpace: 'pre-line' }}>{error}</p>}
                            {!issue && <p className="text-end fw-bold mt-3 mb-0">Tổng tiền: {total.toLocaleString('vi-VN')} ₫</p>}
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="btn btn-outline-secondary" disabled={pending} onClick={onClose}>Hủy</button>
                            <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? 'Đang lưu…' : 'Lưu phiếu'}</button>
                        </div>
                    </form>
                </div>
            </div>
            {showSupplier && <SupplierCreateModal show onClose={() => setShowSupplier(false)} onSaved={(supplier) => {
                if (supplier?.supplierId) {
                    setSuppliers((list) => [...list, supplier]);
                    setSupplierId(supplier.supplierId);
                }
                setSupplierVersion((version) => version + 1);
            }} />}
        </>
    );
}

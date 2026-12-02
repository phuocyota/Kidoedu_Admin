import { useCallback, useId, useState } from 'react';
import AsyncSelect from 'react-select/async';
import { FormField, RequestState } from '../../../components/admin/AdminUI';
import { getInventoryStock, inventoryApi } from '../../../services/inventory';
import { formatCalendarDate, formatQty } from './inventoryFormData';
import { useDebounce } from '../../../hooks/useDebounce';
import { useInventoryQuery } from './inventoryHooks';

export function WarehouseField({ warehouses = [], label = 'Kho', placeholder, ...props }) {
    return <FormField label={label}>
        <select className="form-select" {...props}>
            <option value="">{placeholder ?? (props.required ? 'Chọn kho' : 'Tất cả kho')}</option>
            {warehouses.map((warehouse) => <option key={warehouse.warehouseId} value={warehouse.warehouseId}>{warehouse.warehouseName}</option>)}
        </select>
    </FormField>;
}

export function SelectField({ label, options, placeholder, ...props }) {
    return <FormField label={label}>
        <select className="form-select" {...props}>
            {placeholder && <option value="">{placeholder}</option>}
            {Object.entries(options).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
    </FormField>;
}

export function VariantPicker({ product, variantId, onChange, warehouseId, disabled, required = true, compact = false }) {
    const productId = useId();
    const [failed, setFailed] = useState(false);
    const findProducts = useCallback(async (input) => {
        setFailed(false);
        try {
            const { data } = await inventoryApi.getProducts(input.trim());
            return (data?.data ?? []).map((row) => ({
                value: row.productId, label: row.productName, variants: row.variants ?? [],
            }));
        } catch {
            setFailed(true);
            return [];
        }
    }, []);
    return <div className={compact ? 'admin-variant-stack' : 'admin-field-grid'}>
        <div className="admin-field">
            <label htmlFor={productId} className={compact ? 'visually-hidden' : undefined}>Sản phẩm</label>
            <AsyncSelect inputId={productId} defaultOptions loadOptions={findProducts} value={product}
                classNamePrefix="admin-select" isClearable isDisabled={disabled}
                onChange={(option) => onChange(option, '')}
                placeholder="Tìm tên sản phẩm…" loadingMessage={() => 'Đang tải…'}
                menuPortalTarget={compact ? document.body : undefined}
                styles={compact ? { menuPortal: (base) => ({ ...base, zIndex: 1080 }) } : undefined}
                noOptionsMessage={() => failed ? 'Không tải được sản phẩm. Hãy nhập lại để thử lại.' : 'Không tìm thấy sản phẩm'} />
        </div>
        <FormField label={compact ? <span className="visually-hidden">SKU / Biến thể</span> : 'SKU / Biến thể'}>
            <select className={`form-select${compact ? ' form-select-sm' : ''}`} value={variantId} disabled={disabled || !product} required={required}
                onChange={(event) => onChange(product, event.target.value)}>
                <option value="">Chọn biến thể</option>
                {product?.variants.map((variant) => {
                    const stock = warehouseId ? getInventoryStock(variant, warehouseId) : null;
                    return <option key={variant.variantId} value={variant.variantId}>
                        {variant.variantName}{variant.sku ? ` · ${variant.sku}` : ''}{stock == null ? '' : ` · Tồn ${formatQty(stock)}`}
                    </option>;
                })}
            </select>
        </FormField>
    </div>;
}

function useWarehouseBatches(variantId, warehouseId) {
    const load = useCallback((signal) => inventoryApi.batches(variantId, signal), [variantId]);
    const query = useInventoryQuery(load, warehouseId && variantId ? variantId : null);
    const batches = (query.data ?? []).filter((row) => Number(row.warehouse_id) === Number(warehouseId));
    return { ...query, batches };
}

export function AvailableBatchStock({ variantId, warehouseId, onHand, trackingType }) {
    const query = useWarehouseBatches(variantId, trackingType === 'QUANTITY' ? null : warehouseId);
    if (trackingType === 'QUANTITY') return <p className="align-self-end mb-1">Tồn sổ tại kho nguồn <strong>{formatQty(onHand)}</strong></p>;
    if (!query.data) return <RequestState {...query} />;
    const available = query.batches.reduce((total, batch) => total + Number(batch.remaining_quantity), 0);

    return <div className="align-self-end mb-1">
        <div>Tồn khả dụng theo lô <strong>{formatQty(available)}</strong></div>
        <small className="text-muted">Tồn sổ tại kho nguồn {formatQty(onHand)}</small>
    </div>;
}

export function BatchField({ variantId, warehouseId, value, onChange, compact = false }) {
    const query = useWarehouseBatches(variantId, warehouseId);
    const batches = query.batches.filter((row) => row.platform_batch_id);
    return <div>
        <FormField label={compact ? <span className="visually-hidden">Lô xuất</span> : 'Lô xuất'}>
            <select className="form-select" value={value} onChange={(event) => onChange(event.target.value)}
                disabled={!warehouseId || !variantId || query.loading}>
                <option value="">Tự động (FIFO/FEFO)</option>
                {batches.map((batch) => <option key={batch.platform_batch_id} value={batch.platform_batch_id}>
                    {batch.batch_number} · Còn {formatQty(batch.remaining_quantity)}{batch.expires_on ? ` · HSD ${formatCalendarDate(batch.expires_on)}` : ''}
                </option>)}
            </select>
        </FormField>
        {query.loading && <small role="status">Đang tải danh sách lô…</small>}
        <RequestState error={query.error} retry={query.retry} />
    </div>;
}

function CountBatchPicker({ variantId, selected, onChange, disabled }) {
    const [text, setText] = useState('');
    const term = useDebounce(text.trim(), 250);
    const load = useCallback((signal) => inventoryApi.searchBatches(term, signal), [term]);
    const lookup = useInventoryQuery(load, term && term === text.trim() ? term : null);
    const matching = (lookup.data ?? []).filter((batch) => Number(batch.productDetailId) === Number(variantId));
    return <>
        <div className="admin-field-grid mt-2">
            <FormField label="Tìm số lô đã đăng ký">
                <input className="form-control" type="search" disabled={disabled} value={text}
                    onChange={(event) => { setText(event.target.value); onChange(null); }} />
            </FormField>
            <FormField label="Lô kiểm đếm">
                <select className="form-select" value={selected?.id ?? ''} disabled={disabled || !matching.length}
                    onChange={(event) => onChange(matching.find((batch) => batch.id === event.target.value) ?? null)}>
                    <option value="">Chọn lô của SKU</option>
                    {matching.map((batch) => <option key={batch.id} value={batch.id}>{batch.batchNumber}</option>)}
                </select>
            </FormField>
        </div>
        <RequestState {...lookup} />
        {lookup.data && !matching.length && <small className="text-muted">Không tìm thấy lô phù hợp với SKU đã chọn.</small>}
    </>;
}

export function StocktakeProductPicker({ onAdd, disabled, countExtra = false }) {
    const [product, setProduct] = useState(null);
    const [variantId, setVariantId] = useState('');
    const [batch, setBatch] = useState(null);
    const variant = product?.variants.find((item) => Number(item.variantId) === Number(variantId));
    const needsBatch = countExtra && ['BATCH', 'BATCH_SERIAL'].includes(variant?.trackingType);
    const add = () => {
        if (!variant || (needsBatch && !batch)) return;
        onAdd({
            productDetailId: Number(variant.variantId), productName: product.label,
            detailName: variant.variantName, sku: variant.sku,
            ...(batch && { batchId: batch.id, batchNumber: batch.batchNumber }),
        });
        setVariantId('');
        setBatch(null);
    };
    return <div className="admin-picker">
        <div>
            <VariantPicker product={product} variantId={variantId} required={false} disabled={disabled}
                onChange={(option, id) => { setProduct(option); setVariantId(id); setBatch(null); }} />
            {needsBatch && <CountBatchPicker key={variantId} variantId={variantId} selected={batch} onChange={setBatch} disabled={disabled} />}
        </div>
        <button type="button" className="btn btn-outline-primary" disabled={disabled || !variant || (needsBatch && !batch)} onClick={add}>Thêm SKU</button>
    </div>;
}

export function CursorNav({ pagination, nextCursor, label }) {
    if (pagination.page === 1 && !nextCursor) return null;
    return <nav className="card-footer admin-form-actions" aria-label={label}>
        <button type="button" className="btn btn-outline-secondary" disabled={pagination.page === 1} onClick={pagination.previous}>Trước</button>
        <span className="text-muted">Trang {pagination.page}</span>
        <button type="button" className="btn btn-outline-secondary" disabled={!nextCursor} onClick={() => pagination.next(nextCursor)}>Sau</button>
    </nav>;
}

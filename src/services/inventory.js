import { requestWarehouses } from './warehouse';
import client from '../utils/axiosClient';
import { idempotencyHeaders } from '../utils/inventoryHelpers';

const resources = {
    receipt: '/inventory-receipts', issue: '/inventory-issues',
    transfer: '/inventory-transfers', adjustment: '/inventory-adjustments',
};
const post = (path, payload, key) => client.post(path, payload, { headers: idempotencyHeaders(key) });

export const inventoryApi = {
    list: (type, params, signal) => client.get(resources[type], { params, signal }),
    detail: (type, id, signal) => client.get(`${resources[type]}/${id}`, { signal }),
    create: (type, payload, key) => post(resources[type], payload, key),
    createSupplier: (payload) => client.post('/suppliers', payload),
    updateSupplier: (id, payload) => client.patch(`/suppliers/${id}`, payload),
    deleteSupplier: (id) => client.delete(`/suppliers/${id}`),
    getSuppliers: (signal) => client.get('/suppliers', { signal }),
    listSuppliers: (params, signal) => client.get('/suppliers', { params, signal }),
    getProducts: (q) => client.get('/products/admin-inventory-receipt', { params: { q, limit: 30 } }),
    /** Tìm thẳng SKU (product_detail): "iphone đỏ" → các phân loại khớp mọi từ khoá. */
    searchSkus: (q, signal) => client.get('/products/admin-inventory-skus', { params: { q, limit: 30 }, signal }),
    getWarehouses: requestWarehouses,
    batches: (variantId, signal) => client.get(`/inventory-batches/variant/${variantId}`, { signal }),
    documents: (params, signal) => client.get('/inventory-documents', { params, signal }),
    nextNumber: (kind, signal) => client.get('/inventory-documents/next-number', { params: { kind }, signal }),
    document: (id, signal) => client.get(`/inventory-documents/${encodeURIComponent(id)}`, { signal }),
    reverse: (id, payload, key) => post(`/inventory-documents/${encodeURIComponent(id)}/reverse`, payload, key),
    stocktakes: (params, signal) => client.get('/stocktakes', { params, signal }),
    stocktake: (id, signal) => client.get(`/stocktakes/${encodeURIComponent(id)}`, { signal }),
    createStocktake: (payload, key) => post('/stocktakes', payload, key),
    stocktakeAction: (id, action, payload, key) => {
        const path = `/stocktakes/${encodeURIComponent(id)}/${action}`;
        return key ? post(path, payload, key) : client.post(path, payload);
    },
    searchBatches: (q, signal) => client.get('/inventory-batches/search', { params: { q }, signal }),
    batchTrace: (id, signal) => client.get(`/inventory-batches/${encodeURIComponent(id)}/trace`, { signal }),
    setBatchStatus: (id, payload, key) => client.patch(`/inventory-batches/${encodeURIComponent(id)}/status`, payload, { headers: idempotencyHeaders(key) }),
    shortages: (signal) => client.get('/orders/shortages', { signal }),
    orderTrace: (id, signal) => client.get(`/orders/${encodeURIComponent(id)}/trace`, { signal }),
    history: (variantId, warehouseId, signal) => client.get('/inventory-transactions', { params: { variantId, warehouseId }, signal }),
};

export const getInventoryStock = (variant, warehouseId) => {
    if (Array.isArray(variant.inventory)) {
        return variant.inventory.reduce((total, row) => (
            !warehouseId || Number(row.warehouseId) === Number(warehouseId)
                ? total + Number(row.stockQuantity || 0)
                : total
        ), 0);
    }
    return warehouseId ? null : variant.stockQuantity ?? null;
};

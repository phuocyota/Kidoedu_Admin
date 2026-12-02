import client from '../utils/axiosClient';
import { idempotencyHeaders } from '../utils/inventoryHelpers';

const resource = (type) => type === 'transfer' ? '/inventory-transfers' : type === 'issue' ? '/inventory-issues' : '/inventory-receipts';

export const inventoryApi = {
    list: (type, params, signal) => client.get(resource(type), { params, signal }),
    detail: (type, id, signal) => client.get(`${resource(type)}/${id}`, { signal }),
    create: (type, payload, key) => client.post(resource(type), payload, { headers: idempotencyHeaders(key) }),
    getSuppliers: (signal) => client.get('/suppliers', { signal }),
    getProducts: (q) => client.get('/products/admin-inventory-receipt', { params: { q, limit: 30 } }),
    getWarehouses: (signal) => client.get('/warehouses', { signal }),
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

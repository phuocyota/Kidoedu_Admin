export const inventoryPermissions = {
    read: ['inventory.read'],
    create: ['inventory.read', 'inventory.create'],
    stocktake: ['inventory.read', 'inventory.stocktake'],
};

export const inventoryEntries = [
    { path: '/inventory/receipts', label: 'Nhập kho', kind: 'receipt' },
    { path: '/inventory/issues', label: 'Xuất kho', kind: 'issue' },
    { path: '/inventory/transfers', label: 'Chuyển kho', kind: 'transfer', platform: true },
    { path: '/inventory/adjustments', label: 'Điều chỉnh', kind: 'adjustment', platform: true },
];

export const inventoryNavigation = [
    { path: '/inventory', label: 'Tồn kho', exact: true },
    { path: '/inventory/documents', label: 'Chứng từ', platform: true },
    ...inventoryEntries.map((entry) => ({ ...entry, permissions: inventoryPermissions.create })),
    { path: '/inventory/stocktakes', label: 'Kiểm kho', platform: true },
    { path: '/inventory/trace', label: 'Truy xuất lô', platform: true },
    { path: '/inventory/suppliers', label: 'Nhà cung cấp' },
    { path: '/ware-house', label: 'Kho hàng' },
];

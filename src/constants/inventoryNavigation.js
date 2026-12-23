import {
    ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, Boxes, ClipboardCheck,
    History, LayoutDashboard, PackagePlus, SlidersHorizontal, Warehouse,
} from 'lucide-react';

export const inventoryPermissions = {
    read: ['inventory.read'],
    create: ['inventory.read', 'inventory.create'],
    stocktake: ['inventory.read', 'inventory.stocktake'],
};

export const inventoryEntries = [
    { path: '/inventory/receipts', label: 'Nhập kho', kind: 'receipt', list: true, icon: ArrowDownToLine },
    { path: '/inventory/issues', label: 'Xuất kho', kind: 'issue', list: true, icon: ArrowUpFromLine },
    { path: '/inventory/transfers', label: 'Chuyển kho', kind: 'transfer', platform: true, icon: ArrowLeftRight },
    { path: '/inventory/adjustments', label: 'Điều chỉnh', kind: 'adjustment', platform: true, icon: SlidersHorizontal },
];

export const inventoryNavigation = [
    { path: '/ware-house', label: 'Tổng quan kho', exact: true, icon: LayoutDashboard },
    { path: '/inventory/warehouses', label: 'Danh sách kho', icon: Warehouse },
    { path: '/inventory', label: 'Tồn kho', exact: true, icon: Boxes },
    { path: '/inventory/shortages', label: 'Hàng cần nhập', icon: PackagePlus },
    // Nhập kho / Xuất kho mở màn danh sách (quyền xem); tạo phiếu ở <path>/new (quyền tạo).
    ...inventoryEntries.map((entry) => ({ ...entry, permissions: entry.list ? inventoryPermissions.read : inventoryPermissions.create })),
    { path: '/inventory/stocktakes', label: 'Kiểm kho', platform: true, icon: ClipboardCheck },
    { path: '/inventory/trace', label: 'Truy xuất lô', platform: true, icon: History },
];

/** Màn danh sách của từng loại phiếu (nhập / xuất); loại khác quay về tồn kho. */
export const inventoryListPath = (kind) => inventoryEntries.find((entry) => entry.kind === kind && entry.list)?.path ?? '/inventory';

export const isInventoryPath = (path) => inventoryNavigation.some(({ path: base, exact }) =>
    path === base || (!exact && path.startsWith(base + '/')));

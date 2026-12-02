import {
    ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, Boxes, ClipboardCheck, Files,
    History, LayoutDashboard, SlidersHorizontal, Truck,
} from 'lucide-react';

export const inventoryPermissions = {
    read: ['inventory.read'],
    create: ['inventory.read', 'inventory.create'],
    stocktake: ['inventory.read', 'inventory.stocktake'],
};

export const inventoryEntries = [
    { path: '/inventory/receipts', label: 'Nhập kho', kind: 'receipt', icon: ArrowDownToLine },
    { path: '/inventory/issues', label: 'Xuất kho', kind: 'issue', icon: ArrowUpFromLine },
    { path: '/inventory/transfers', label: 'Chuyển kho', kind: 'transfer', platform: true, icon: ArrowLeftRight },
    { path: '/inventory/adjustments', label: 'Điều chỉnh', kind: 'adjustment', platform: true, icon: SlidersHorizontal },
];

export const inventoryNavigation = [
    { path: '/ware-house', label: 'Tổng quan kho', exact: true, icon: LayoutDashboard },
    { path: '/inventory', label: 'Tồn kho', exact: true, icon: Boxes },
    ...inventoryEntries.map((entry) => ({ ...entry, permissions: inventoryPermissions.create })),
    { path: '/inventory/documents', label: 'Chứng từ', platform: true, icon: Files },
    { path: '/inventory-receipts', label: 'Phiếu nhập / xuất', exact: true, icon: Files },
    { path: '/inventory/stocktakes', label: 'Kiểm kho', platform: true, icon: ClipboardCheck },
    { path: '/inventory/trace', label: 'Truy xuất lô', platform: true, icon: History },
    { path: '/inventory/suppliers', label: 'Nhà cung cấp', icon: Truck },
];

export const isInventoryPath = (path) => inventoryNavigation.some(({ path: base, exact }) =>
    path === base || (!exact && path.startsWith(base + '/')));

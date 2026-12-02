import { Link, NavLink, useLocation } from 'react-router-dom';
import { hasPermission } from '../../utils/permission';
import { inventoryNavigation, inventoryPermissions } from '../../constants/inventoryNavigation';
import { useLegacyInventory } from '../../pages/admin/Inventory/InventoryPlatform';

const sections = [
    {
        label: 'Phân tích',
        items: [
            { path: 'dashboard', icon: 'grid-1x2', label: 'Tổng quan' },
            { path: 'reports', icon: 'bar-chart-line', label: 'Báo cáo', permission: 'report.read' },
        ],
    },
    {
        label: 'Vận hành',
        items: [
            { path: 'orders', icon: 'receipt', label: 'Đơn hàng', permission: 'order.read' },
            { path: 'products', icon: 'boxes', label: 'Sản phẩm', permission: 'product.read' },
            { path: 'inventory', icon: 'box-seam', label: 'Kho', permission: 'inventory.read', group: true },
            { path: 'payments', icon: 'credit-card', label: 'Thanh toán', permission: 'shipping.payment.read' },
            { path: 'shipping', icon: 'truck', label: 'Vận chuyển', permission: 'shipping.payment.read' },
        ],
    },
    {
        label: 'Tiếp thị',
        items: [
            { path: 'coupons', icon: 'ticket-perforated', label: 'Phiếu giảm giá', permission: 'product.create' },
            { path: 'banners', icon: 'images', label: 'Banner', permission: 'banner.read' },
            { path: 'chatbotscripts', icon: 'chat-dots', label: 'Kịch bản chatbot', permission: 'chatbot.create' },
        ],
    },
    {
        label: 'Hệ thống',
        items: [
            { path: 'users', icon: 'people', label: 'Người dùng', permission: 'user.read' },
            { path: 'settings', icon: 'gear', label: 'Cài đặt', permission: 'system.read' },
        ],
    },
];

function InventoryMenu({ currentPath, onNavigate }) {
    const legacy = useLegacyInventory();
    const active = currentPath === '/ware-house' || currentPath === '/inventory-receipts'
        || currentPath === '/inventory' || currentPath.startsWith('/inventory/');
    return <details className="kido-nav-details" key={active} open={active}>
        <summary className="kido-nav-link">
            <i className="bi bi-box-seam" aria-hidden="true" /><span>Kho</span>
            <i className="bi bi-chevron-down kido-nav-chevron" aria-hidden="true" />
        </summary>
        <ul className="kido-nav-submenu">
            {inventoryNavigation.filter(({ permissions, platform }) => (!platform || !legacy) && hasPermission(permissions ?? inventoryPermissions.read))
                .map(({ path, label, exact }) => <li key={path}>
                    <NavLink end={exact} to={path} onClick={onNavigate} className="kido-nav-link">{label}</NavLink>
                </li>)}
        </ul>
    </details>;
}

export default function SidebarMenu({ onNavigate }) {
    const { pathname } = useLocation();
    const currentPath = pathname.replace(/\/+$/, '');

    return (
        <nav className="kido-nav" aria-label="Điều hướng quản trị">
            {sections.map(({ label, items }) => {
                const visibleItems = items.filter(({ permission }) => !permission || hasPermission([permission]));
                if (!visibleItems.length) return null;

                return (
                    <div className="kido-nav-group" key={label}>
                        <p>{label}</p>
                        <ul>
                            {visibleItems.map(({ path, label: name, icon, group }) => {
                                const to = `/${path}`;
                                if (group) return <li key={path}><InventoryMenu currentPath={currentPath} onNavigate={onNavigate} /></li>;
                                return (
                                    <li key={path}>
                                        <Link to={to} onClick={onNavigate} className="kido-nav-link"
                                            aria-current={currentPath === to ? 'page' : undefined}>
                                            <i className={`bi bi-${icon}`} aria-hidden="true" />
                                            <span>{name}</span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                );
            })}
        </nav>
    );
}

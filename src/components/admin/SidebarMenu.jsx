import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
    BarChart3, BookOpen, ChevronDown, CreditCard, Images, LayoutDashboard, MessageSquare,
    Package, Settings, ShoppingBag, Tags, TicketPercent, Truck, UserRound, Users, Warehouse,
} from 'lucide-react';
import { hasPermission } from '../../utils/permission';
import { isInventoryPath } from '../../constants/inventoryNavigation';
import { useInventoryNavigation } from '../../pages/admin/Inventory/InventoryPlatform';

const sections = [
    [
        { path: '/dashboard', icon: LayoutDashboard, label: 'Tổng quan' },
        { path: '/reports', icon: BarChart3, label: 'Báo cáo', permission: 'report.read' },
    ],
    [
        { path: '/orders', icon: ShoppingBag, label: 'Đơn hàng', permission: 'order.read' },
        { path: '/customers', icon: UserRound, label: 'Khách hàng', permission: 'user.read', matchNested: true },
        { path: '/products', icon: Package, label: 'Sản phẩm', permission: 'product.read' },
        { path: '/attributes', icon: Tags, label: 'Thuộc tính & Tag' },
        { path: '/inventory', label: 'Kho', permission: 'inventory.read', group: true },
        { path: '/inventory/suppliers', icon: Truck, label: 'Nhà cung cấp', permission: 'inventory.read', matchNested: true },
        { path: '/payments', icon: CreditCard, label: 'Thanh toán', permission: 'shipping.payment.read' },
        { path: '/shipping', icon: Truck, label: 'Vận chuyển', permission: 'shipping.payment.read' },
    ],
    [
        { path: '/coupons', icon: TicketPercent, label: 'Phiếu giảm giá', permission: 'product.create' },
        { path: '/banners', icon: Images, label: 'Banner', permission: 'banner.read' },
        { path: '/chatbotscripts', icon: MessageSquare, label: 'Kịch bản chatbot', permission: 'chatbot.create' },
    ],
    [
        { path: '/users', icon: Users, label: 'Người dùng', permission: 'user.read' },
        { path: '/settings', icon: Settings, label: 'Cài đặt', permission: 'system.read' },
        { path: '/huong-dan', icon: BookOpen, label: 'Hướng dẫn' },
    ],
];

function InventoryMenu({ active, collapsed, onExpand, onNavigate }) {
    const entries = useInventoryNavigation();
    const [expanded, setExpanded] = useState(active);
    const open = !collapsed && expanded;
    return <>
        <button className="kido-nav-link" type="button" aria-label="Kho" aria-expanded={open}
            title={collapsed ? 'Kho' : undefined} data-active={active}
            onClick={() => { if (collapsed) onExpand(); setExpanded(collapsed || !expanded); }}>
            <Warehouse size={19} /><span>Kho</span><ChevronDown size={15} className="kido-nav-chevron" />
        </button>
        {open && <ul className="kido-nav-submenu">
            {entries.map(({ path, label, exact }) => <li key={path}>
                <NavLink end={exact} to={path} onClick={onNavigate} className="kido-nav-link">{label}</NavLink>
            </li>)}
        </ul>}
    </>;
}

export default function SidebarMenu({ collapsed, onExpand, onNavigate }) {
    const { pathname } = useLocation();
    const currentPath = pathname.replace(/\/+$/, '');
    const inInventory = isInventoryPath(currentPath);

    return <nav className="kido-nav" aria-label="Điều hướng quản trị">
        {sections.map((items) => {
            const visibleItems = items.filter(({ permission }) => !permission || hasPermission([permission]));
            if (!visibleItems.length) return null;
            return <ul className="kido-nav-group" key={items[0].path}>
                {visibleItems.map(({ path, label, icon: Icon, group, matchNested }) => <li key={path}>
                    {group ? <InventoryMenu key={inInventory} active={inInventory} collapsed={collapsed}
                        onExpand={onExpand} onNavigate={onNavigate} />
                        : <Link to={path} onClick={onNavigate} className="kido-nav-link" aria-label={label}
                            title={collapsed ? label : undefined}
                            aria-current={currentPath === path || (matchNested && currentPath.startsWith(path + '/')) ? 'page' : undefined}>
                            <Icon size={19} /><span>{label}</span>
                        </Link>}
                </li>)}
            </ul>;
        })}
    </nav>;
}

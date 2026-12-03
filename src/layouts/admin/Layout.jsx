import { useEffect, useRef, useState } from 'react';
import Snackbar from '@mui/material/Snackbar';
import { Files } from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import 'bootstrap-icons/font/bootstrap-icons.css';
import { PageHeader, Tabs } from '../../components/admin/AdminUI';
import { sidebarPreferenceKey } from '../../constants/site';
import { isInventoryPath } from '../../constants/inventoryNavigation';
import { useInventoryNavigation, useLegacyInventory } from '../../pages/admin/Inventory/InventoryPlatform';
import Header from './Header';
import { useOrderRealtime } from '../../hooks/useOrderRealtime';
import Sidebar from './Sidebar';
import './AdminLayout.css';
import './AdminTheme.css';

function InventoryHub({ title }) {
    const entries = useInventoryNavigation();
    const legacy = useLegacyInventory();
    const showDocuments = !['Chứng từ kho', 'Phiếu nhập xuất kho'].includes(title);
    return <PageHeader title="Quản lý kho" level="h2" eyebrow="Vận hành / Kho"
        description="Theo dõi tồn kho, chứng từ và luồng hàng giữa các kho."
        actions={showDocuments && <Link className="btn btn-outline-secondary" to={legacy ? '/inventory-receipts' : '/inventory/documents'}>
            <Files size={16} /> Xem chứng từ
        </Link>}>
        <Tabs items={entries} label="Nghiệp vụ kho" />
    </PageHeader>;
}

export default function Layout({ title }) {
    const [collapsed, setCollapsed] = useState(() => localStorage.getItem(sidebarPreferenceKey) === '1');
    const toggleSidebar = () => {
        const next = !collapsed;
        setCollapsed(next);
        localStorage.setItem(sidebarPreferenceKey, next ? '1' : '0');
    };
    const mobileNav = useRef(null);
    const [forbidden, setForbidden] = useState(false);
    const [orderNotice, clearOrderNotice] = useOrderRealtime();

    useEffect(() => {
        const notifyForbidden = () => setForbidden(true);
        window.addEventListener('admin-api-forbidden', notifyForbidden);
        return () => window.removeEventListener('admin-api-forbidden', notifyForbidden);
    }, []);
    const { pathname } = useLocation();
    const isInventory = isInventoryPath(pathname.replace(/\/+$/, ''));

    useEffect(() => {
        mobileNav.current?.close();
    }, [pathname]);

    useEffect(() => {
        const desktop = window.matchMedia('(min-width: 992px)');
        const closeOnDesktop = (event) => {
            if (event.matches) mobileNav.current?.close();
        };
        desktop.addEventListener('change', closeOnDesktop);
        return () => desktop.removeEventListener('change', closeOnDesktop);
    }, []);

    return (
        <div className={`kido-admin${collapsed ? ' kido-admin--collapsed' : ''}`}>
            <Snackbar open={forbidden} autoHideDuration={4000} onClose={() => setForbidden(false)}
                message="Không có quyền" anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} />
            <Snackbar key={orderNotice?.key} open={!!orderNotice} autoHideDuration={6000} onClose={clearOrderNotice}
                message={orderNotice?.message} anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
                action={<Link className="btn btn-sm btn-light" to="/orders" onClick={clearOrderNotice}>Xem</Link>} />
            <div className="kido-desktop-nav"><Sidebar collapsed={collapsed} onCollapse={toggleSidebar} /></div>
            <dialog
                className="kido-mobile-nav"
                id="admin-mobile-menu"
                ref={mobileNav}
                aria-label="Menu quản trị"
                onClick={(event) => {
                    if (event.target === event.currentTarget) mobileNav.current?.close();
                }}
            >
                <Sidebar onClose={() => mobileNav.current?.close()} />
            </dialog>
            <div className="kido-workspace">
                <Header title={title} parent={isInventory ? 'Kho' : undefined} onOpenMenu={() => mobileNav.current?.showModal()} />
                <main className="kido-content" id="admin-content" tabIndex={-1}>
                    {isInventory && <InventoryHub title={title} />}
                    <Outlet />
                </main>
            </div>
        </div>
    );
}

import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronsLeft, ChevronsRight, GraduationCap, Store, X } from 'lucide-react';
import SidebarMenu from '../../components/admin/SidebarMenu';
import { STOREFRONT_URL } from '../../constants/site';

export default function Sidebar({ collapsed = false, onCollapse, onClose }) {
    const collapseLabel = collapsed ? 'Mở rộng menu' : 'Thu gọn menu';
    return (
        <aside className="kido-sidebar" aria-label="KidoEdu quản trị">
            <div className="kido-sidebar-header">
                <Link to="/dashboard" className="kido-brand" aria-label="KidoEdu · Tổng quan" onClick={onClose}>
                    <span className="kido-brand-mark"><GraduationCap size={22} /></span>
                    <span className="kido-brand-name"><strong>KidoEdu</strong><small>Hệ thống quản trị</small></span>
                </Link>
                {onClose && <button type="button" className="kido-icon-button kido-menu-close"
                    aria-label="Đóng menu" onClick={onClose}><X size={20} /></button>}
            </div>
            <SidebarMenu collapsed={collapsed} onExpand={onCollapse} onNavigate={onClose} />
            <div className="kido-sidebar-footer">
                <a className="kido-nav-link" href={STOREFRONT_URL} target="_blank" rel="noreferrer" onClick={onClose}
                    aria-label="Về cửa hàng" title={collapsed ? 'Về cửa hàng' : undefined}>
                    <Store size={18} /><span>Về cửa hàng</span><ArrowUpRight className="kido-external-icon" size={13} />
                </a>
                {onCollapse && <button type="button" className="kido-nav-link" onClick={onCollapse}
                    aria-label={collapseLabel} title={collapseLabel} aria-expanded={!collapsed}>
                    {collapsed ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}<span>{collapseLabel}</span>
                </button>}
            </div>
        </aside>
    );
}

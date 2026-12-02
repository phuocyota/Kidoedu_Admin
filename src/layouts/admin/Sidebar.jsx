import { Link } from 'react-router-dom';
import SidebarMenu from '../../components/admin/SidebarMenu';
import Logo from '../../assets/admin/Logo.png';
import { STOREFRONT_URL } from '../../constants/site';

export default function Sidebar({ onClose }) {
    return (
        <aside className="kido-sidebar" aria-label="KidoEdu quản trị">
            <div className="kido-sidebar-header">
                <Link to="/dashboard" className="kido-brand" onClick={onClose}>
                    <span className="kido-brand-mark"><img src={Logo} alt="" /></span>
                    <span><strong>KidoEdu</strong><small>Cổng quản trị</small></span>
                </Link>
                {onClose && (
                    <button type="button" className="kido-icon-button kido-menu-close"
                        aria-label="Đóng menu" onClick={onClose}>
                        <i className="bi bi-x-lg" aria-hidden="true" />
                    </button>
                )}
            </div>
            <SidebarMenu onNavigate={onClose} />
            <div className="kido-sidebar-footer">
                <a href={STOREFRONT_URL} target="_blank" rel="noreferrer" onClick={onClose}>
                    <i className="bi bi-shop-window" aria-hidden="true" />
                    <span>Về cửa hàng</span>
                    <i className="bi bi-arrow-up-right" aria-hidden="true" />
                </a>
            </div>
        </aside>
    );
}

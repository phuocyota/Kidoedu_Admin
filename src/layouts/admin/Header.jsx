import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Building2, ChevronDown, ChevronRight, History, LogOut, Menu, Store } from 'lucide-react';
import ActivityLogModal from '../../components/admin/ActivityLogModal';
import { getAuthInfo } from '../../utils/getAuthInfo';
import { sidebarPreferenceKey, STOREFRONT_URL } from '../../constants/site';

const roleLabels = { ADMIN: 'Quản trị viên', STAFF: 'Nhân viên' };

export default function Header({ title, parent, onOpenMenu }) {
    const [showLog, setShowLog] = useState(false);
    const navigate = useNavigate();
    const auth = getAuthInfo();
    const role = roleLabels[auth?.role?.name] ?? 'Tài khoản';
    const name = auth?.fullName || auth?.email?.split('@')[0] || role;
    const initials = name.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
    const branch = auth?.branchName || auth?.storeName;

    const logout = () => {
        const sidebar = localStorage.getItem(sidebarPreferenceKey);
        localStorage.clear();
        if (sidebar !== null) localStorage.setItem(sidebarPreferenceKey, sidebar);
        navigate('/login', { replace: true });
    };

    return (
        <>
            <header className="kido-topbar">
                <div className="kido-topbar-location">
                    <button type="button" className="kido-icon-button kido-menu-toggle" aria-label="Mở menu quản trị"
                        aria-haspopup="dialog" aria-controls="admin-mobile-menu" onClick={onOpenMenu}>
                        <Menu size={20} />
                    </button>
                    <div className="kido-breadcrumb">
                        {parent && <span className="kido-breadcrumb-parent">{parent}<ChevronRight size={12} /></span>}
                        <span aria-current="page">{title}</span>
                    </div>
                </div>
                <div className="kido-topbar-actions">
                    {branch && <span className="kido-branch"><Building2 size={15} />{branch}</span>}
                    <div className="dropdown">
                        <button type="button" className="kido-icon-button" data-bs-toggle="dropdown"
                            aria-label="Thông báo và hoạt động" aria-expanded="false" title="Thông báo và hoạt động">
                            <Bell size={20} />
                        </button>
                        <ul className="dropdown-menu dropdown-menu-end kido-account-menu">
                            <li><button type="button" className="dropdown-item" onClick={() => setShowLog(true)}>
                                <History size={16} /> Nhật ký hoạt động
                            </button></li>
                        </ul>
                    </div>
                    {auth && <div className="dropdown">
                        <button type="button" className="kido-account" data-bs-toggle="dropdown"
                            aria-label="Menu tài khoản" aria-expanded="false">
                            <span className="kido-avatar" aria-hidden="true">{initials || 'K'}</span>
                            <span className="kido-account-name"><strong>{name}</strong><small>{role}</small></span>
                            <ChevronDown className="kido-account-chevron" size={15} />
                        </button>
                        <ul className="dropdown-menu dropdown-menu-end kido-account-menu">
                            <li><span className="dropdown-header text-break">{auth.email}</span></li>
                            <li><a href={STOREFRONT_URL} target="_blank" rel="noreferrer" className="dropdown-item">
                                <Store size={16} /> Về cửa hàng
                            </a></li>
                            <li><button type="button" className="dropdown-item text-danger" onClick={logout}>
                                <LogOut size={16} /> Đăng xuất
                            </button></li>
                        </ul>
                    </div>}
                </div>
            </header>
            {showLog && <ActivityLogModal onClose={() => setShowLog(false)} />}
        </>
    );
}

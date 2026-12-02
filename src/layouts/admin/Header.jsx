import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ActivityLogModal from '../../components/admin/ActivityLogModal';
import { getAuthInfo } from '../../utils/getAuthInfo';
import { STOREFRONT_URL } from '../../constants/site';

const roleLabels = { ADMIN: 'Quản trị viên', STAFF: 'Nhân viên' };

export default function Header({ title, onOpenMenu }) {
    const [showLog, setShowLog] = useState(false);
    const navigate = useNavigate();
    const auth = getAuthInfo();
    const role = roleLabels[auth?.role?.name] ?? 'Tài khoản';

    const logout = () => {
        localStorage.clear();
        navigate('/login', { replace: true });
    };

    return (
        <>
            <header className="kido-topbar">
                <div className="kido-topbar-location">
                    <button
                        type="button"
                        className="kido-icon-button kido-menu-toggle"
                        aria-label="Mở menu quản trị"
                        aria-haspopup="dialog"
                        aria-controls="admin-mobile-menu"
                        onClick={onOpenMenu}
                    >
                        <i className="bi bi-list" aria-hidden="true" />
                    </button>
                    <div className="kido-breadcrumb">
                        <span>Quản trị</span>
                        <i className="bi bi-chevron-right" aria-hidden="true" />
                        <span aria-current="page">{title}</span>
                    </div>
                </div>
                <div className="kido-topbar-actions">
                    <button
                        type="button"
                        className="kido-icon-button"
                        aria-label="Nhật ký hoạt động"
                        title="Nhật ký hoạt động"
                        onClick={() => setShowLog(true)}
                    >
                        <i className="bi bi-clock-history" aria-hidden="true" />
                    </button>
                    {auth && (
                        <div className="dropdown">
                            <button type="button" className="kido-account" data-bs-toggle="dropdown"
                                aria-label="Menu tài khoản" aria-expanded="false">
                                <span className="kido-avatar" aria-hidden="true">
                                    {auth.email?.charAt(0).toUpperCase() || 'K'}
                                </span>
                                <span className="kido-account-name">{role}</span>
                                <i className="bi bi-chevron-down" aria-hidden="true" />
                            </button>
                            <ul className="dropdown-menu dropdown-menu-end kido-account-menu">
                                <li><span className="dropdown-header text-break">{auth.email}</span></li>
                                <li><a href={STOREFRONT_URL} target="_blank" rel="noreferrer" className="dropdown-item">Về cửa hàng</a></li>
                                <li><button type="button" className="dropdown-item" onClick={logout}>Đăng xuất</button></li>
                            </ul>
                        </div>
                    )}
                </div>
            </header>
            {showLog && <ActivityLogModal onClose={() => setShowLog(false)} />}
        </>
    );
}

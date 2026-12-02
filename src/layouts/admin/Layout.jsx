import { useEffect, useRef, useState } from 'react';
import Snackbar from '@mui/material/Snackbar';
import { Outlet, useLocation } from 'react-router-dom';
import 'bootstrap-icons/font/bootstrap-icons.css';
import Header from './Header';
import Sidebar from './Sidebar';
import './AdminLayout.css';

export default function Layout({ title }) {
    const mobileNav = useRef(null);
    const [forbidden, setForbidden] = useState(false);

    useEffect(() => {
        const notifyForbidden = () => setForbidden(true);
        window.addEventListener('admin-api-forbidden', notifyForbidden);
        return () => window.removeEventListener('admin-api-forbidden', notifyForbidden);
    }, []);
    const { pathname } = useLocation();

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
        <div className="kido-admin">
            <Snackbar open={forbidden} autoHideDuration={4000} onClose={() => setForbidden(false)}
                message="Không có quyền" anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} />
            <div className="kido-desktop-nav"><Sidebar /></div>
            <dialog
                className="kido-mobile-nav"
                ref={mobileNav}
                aria-label="Menu quản trị"
                onClick={(event) => {
                    if (event.target === event.currentTarget) mobileNav.current?.close();
                }}
            >
                <Sidebar onClose={() => mobileNav.current?.close()} />
            </dialog>
            <div className="kido-workspace">
                <Header title={title} onOpenMenu={() => mobileNav.current?.showModal()} />
                <main className="kido-content" id="admin-content" tabIndex={-1}>
                    <Outlet />
                </main>
            </div>
        </div>
    );
}

import { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Inbox, Search, SlidersHorizontal } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';

export function PageHeader({ title, eyebrow, description, actions, leading, children, level = 'h1' }) {
    const Heading = level;
    return <header className={`admin-page-header${children ? ' admin-page-header--joined' : ''}`}>
        <div className="admin-page-heading">
            {leading}
            <div>
                {eyebrow && <span className="admin-eyebrow">{eyebrow}</span>}
                <Heading>{title}</Heading>
                {description && <p>{description}</p>}
            </div>
        </div>
        {actions && <div className="admin-page-actions">{actions}</div>}
        {children}
    </header>;
}

export function Tabs({ items, label }) {
    const ref = useRef(null);
    const { pathname } = useLocation();

    useEffect(() => {
        const strip = ref.current;
        const active = strip.querySelector('[aria-current="page"]');
        if (!active) return;
        const tab = active.getBoundingClientRect();
        const bounds = strip.getBoundingClientRect();
        if (tab.left < bounds.left || tab.right > bounds.right) {
            strip.scrollLeft += tab.left - bounds.left - 8;
        }
    }, [items.length, pathname]);

    return <nav ref={ref} className="admin-tabs" aria-label={label}>
        {items.map(({ path, label: name, icon: Icon, exact }) => <NavLink key={path} to={path} end={exact}>
            <Icon size={16} />{name}
        </NavLink>)}
    </nav>;
}

export function Toolbar({ children, more, className = '' }) {
    const [expanded, setExpanded] = useState(false);
    const filtersId = useId();
    return <div className={`admin-toolbar ${className}`}>
        <div className="admin-toolbar-row">
            {children}
            {more && <button type="button" className="btn btn-outline-secondary" aria-expanded={expanded}
                aria-controls={filtersId} onClick={() => setExpanded(!expanded)}>
                <SlidersHorizontal size={15} /> Lọc thêm
            </button>}
        </div>
        {more && <div id={filtersId} className="admin-toolbar-more" hidden={!expanded}>
            <div className="admin-filters">{more}</div>
        </div>}
    </div>;
}

export function SearchField({ label, ...inputProps }) {
    return <label className="admin-search">
        <span className="visually-hidden">{label}</span><Search size={16} aria-hidden="true" />
        <input type="search" className="form-control" {...inputProps} />
    </label>;
}

export function Pagination({ label, page, pageCount, total, count, hasNext, onPrevious, onNext }) {
    return <nav className="admin-pagination" aria-label={label}>
        {total != null ? <span>Tổng số: {total.toLocaleString('vi-VN')} bản ghi</span>
            : count != null ? <span>{count.toLocaleString('vi-VN')} bản ghi trên trang</span> : <span />}
        <div>
            <button type="button" className="btn btn-outline-secondary" disabled={page <= 1} onClick={onPrevious}>
                <ChevronLeft size={15} /> Trước
            </button>
            <span>Trang {page}{pageCount != null && ` / ${pageCount}`}</span>
            <button type="button" className="btn btn-outline-secondary" disabled={!hasNext} onClick={onNext}>
                Sau <ChevronRight size={15} />
            </button>
        </div>
    </nav>;
}

export function DataTable({ columns, rows, rowKey, footer, empty = 'Chưa có dữ liệu.' }) {
    return <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
            <thead><tr>{columns.map(({ label, key, className }) => <th key={key} scope="col" className={className}>{label}</th>)}</tr></thead>
            <tbody>{rows.length ? rows.map((row, index) => <tr key={rowKey(row, index)}>
                {columns.map(({ key, render, className }) => <td key={key} className={className}>{render ? render(row) : row[key] ?? '—'}</td>)}
            </tr>) : <tr><td colSpan={columns.length}><EmptyState>{empty}</EmptyState></td></tr>}</tbody>
            {footer && <tfoot>{footer}</tfoot>}
        </table>
    </div>;
}

export function EmptyState({ children }) {
    return <div className="admin-empty"><Inbox size={22} aria-hidden="true" />{children}</div>;
}

export function RequestState({ loading, error, retry, empty }) {
    if (loading) return <div className="admin-empty" role="status">
        <span className="spinner-border spinner-border-sm" aria-hidden="true" />Đang tải…
    </div>;
    if (!error) return empty ? <EmptyState>{empty}</EmptyState> : null;
    return <div className="admin-empty admin-error" role="alert">
        <AlertCircle size={22} aria-hidden="true" />
        <span>{error}</span>
        {retry && <button type="button" className="btn btn-accent" onClick={retry}>Thử lại</button>}
    </div>;
}

export function StatCard({ icon: Icon, tone = 'blue', label, value, note, accent = false }) {
    return <article className={`card admin-stat admin-stat--${tone}${accent ? ' admin-stat--accent' : ''}`}>
        <div className="admin-stat-icon"><Icon size={20} /></div>
        <div className="admin-stat-copy">
            <div className="admin-stat-label">{label}</div>
            <div className="admin-stat-value">{value}</div>
            {note && <p>{note}</p>}
        </div>
    </article>;
}

export function FormSection({ title, actions, children }) {
    return <section className="admin-form-section">
        <div className="admin-form-section-heading"><h3>{title}</h3>{actions}</div>
        {children}
    </section>;
}

export function StatusBadge({ children, tone = 'neutral' }) {
    return <span className={`admin-status admin-status--${tone}`}>{children}</span>;
}

export function ConfirmDialog({ title, children, confirmLabel, pending, error, onClose, onConfirm }) {
    const titleId = useId();
    return <Dialog open className="admin-confirm" onClose={pending ? undefined : onClose} disableEscapeKeyDown={pending}
        aria-labelledby={titleId} fullWidth maxWidth="xs">
        <form onSubmit={(event) => { event.preventDefault(); onConfirm(); }}>
            <DialogTitle id={titleId}>{title}</DialogTitle>
            <DialogContent dividers>
                <fieldset disabled={pending}>{children}</fieldset>
                {error && <div className="mt-3"><RequestState error={error} /></div>}
            </DialogContent>
            <DialogActions>
                <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={pending}>Đóng</button>
                <button type="submit" className="btn btn-danger" disabled={pending}>{pending ? 'Đang xử lý…' : confirmLabel}</button>
            </DialogActions>
        </form>
    </Dialog>;
}

export function FormField({ label, children, className = '' }) {
    return <label className={`admin-field ${className}`}>{label}{children}</label>;
}

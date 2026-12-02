import { useId } from 'react';
import { Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';

export function PageHeader({ title, actions }) {
    return <div className="admin-page-header"><h1>{title}</h1>{actions}</div>;
}

export function DataTable({ columns, rows, rowKey, empty = 'Chưa có dữ liệu.' }) {
    if (!rows.length) return <div className="admin-empty">{empty}</div>;
    return <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
            <thead><tr>{columns.map(({ label, key }) => <th key={key} scope="col">{label}</th>)}</tr></thead>
            <tbody>{rows.map((row, index) => <tr key={rowKey(row, index)}>
                {columns.map(({ key, render }) => <td key={key}>{render ? render(row) : row[key] ?? '—'}</td>)}
            </tr>)}</tbody>
        </table>
    </div>;
}

export function RequestState({ loading, error, retry }) {
    if (loading) return <div className="admin-empty" role="status">
        <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />Đang tải…
    </div>;
    if (!error) return null;
    return <div className="alert alert-danger admin-error" role="alert">
        {error}{retry && <button type="button" className="btn btn-link p-0 ms-2" onClick={retry}>Thử lại</button>}
    </div>;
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

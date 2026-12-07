import { useEffect, useId, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { SearchField, StatusBadge, Toolbar } from '../../../components/admin/AdminUI';
import { errorMessage } from './attributeApi';

export const dataTypes = {
    TEXT: 'Chữ',
    NUMBER: 'Số',
    BOOLEAN: 'Có/Không',
    DATE: 'Ngày',
    SELECT: 'Chọn một',
    MULTI_SELECT: 'Chọn nhiều',
};

export const hasOptions = (type) => type === 'SELECT' || type === 'MULTI_SELECT';

export function useRequest(load, fallback) {
    const [state, setState] = useState(null);
    const [version, setVersion] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        load(controller.signal)
            .then((data) => {
                if (!controller.signal.aborted) setState({ load, version, data });
            })
            .catch((error) => {
                if (!controller.signal.aborted) setState({ load, version, error: errorMessage(error, fallback) });
            });
        return () => controller.abort();
    }, [load, version, fallback]);

    const current = state?.load === load && state.version === version;
    return { data: current ? state.data : undefined, error: current ? state.error : undefined,
        loading: !current, retry: () => setVersion((value) => value + 1) };
}

export function ListFilters({ label, placeholder, inactiveLabel, status, setStatus, setQuery, children }) {
    return <form onSubmit={(event) => {
        event.preventDefault();
        setQuery(new FormData(event.currentTarget).get('q').trim());
    }}>
        <Toolbar>
            <SearchField name="q" label={label} placeholder={placeholder} />
            <button type="submit" className="btn btn-outline-secondary">Tìm</button>
            <select className="form-select" aria-label="Lọc theo trạng thái" value={status}
                onChange={(event) => setStatus(event.target.value)}>
                <option value="">Tất cả</option>
                <option value="1">Đang dùng</option>
                <option value="0">{inactiveLabel}</option>
            </select>
            {children}
        </Toolbar>
    </form>;
}

export function ItemStatus({ status, inactive = 'Ngừng dùng' }) {
    return Number(status) === 1 ? <StatusBadge tone="positive">Đang dùng</StatusBadge>
        : <StatusBadge tone="neutral">{inactive}</StatusBadge>;
}

export function ActionDialog({ title, onClose, onSubmit, submitLabel, pending, error, children,
    extraActions, submitDisabled = false, danger = false, maxWidth = 'sm' }) {
    const id = useId();
    return <Dialog open fullWidth maxWidth={maxWidth} className="admin-confirm" aria-labelledby={id}
        disableEscapeKeyDown={pending} onClose={pending ? undefined : onClose}>
        <form className="d-flex flex-column" style={{ minHeight: 0 }}
            onSubmit={(event) => { event.preventDefault(); if (!pending && !submitDisabled) onSubmit?.(); }}>
            <DialogTitle id={id}>{title}</DialogTitle>
            <DialogContent dividers>
                <fieldset disabled={pending}>{children}</fieldset>
                {error && <div className="alert alert-danger mt-3 mb-0" role="alert">{error}</div>}
            </DialogContent>
            <DialogActions className="flex-wrap">
                <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={pending}>Đóng</button>
                {extraActions}
                {onSubmit && <button type="submit" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
                    disabled={pending || submitDisabled}>{pending ? 'Đang xử lý…' : submitLabel}</button>}
            </DialogActions>
        </form>
    </Dialog>;
}

export const moveItem = (items, index, direction) => {
    const next = [...items];
    const target = index + direction;
    [next[index], next[target]] = [next[target], next[index]];
    return next;
};

export function OrderButtons({ label, index, count, onMove }) {
    return <div className="btn-group">
        <button type="button" className="btn btn-sm btn-outline-secondary" aria-label={`Đưa ${label} lên`}
            title="Đưa lên" disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp size={15} /></button>
        <button type="button" className="btn btn-sm btn-outline-secondary" aria-label={`Đưa ${label} xuống`}
            title="Đưa xuống" disabled={index === count - 1} onClick={() => onMove(1)}><ArrowDown size={15} /></button>
    </div>;
}

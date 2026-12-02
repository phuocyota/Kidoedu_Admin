import { useCallback, useEffect, useMemo, useState } from 'react';
import { inventoryApi } from '../../../services/inventory';
import { hasPermission } from '../../../utils/permission';
import { ConfirmDialog, DataTable, FormField, PageHeader, RequestState, StatusBadge } from '../../../components/admin/AdminUI';
import SupplierCreateModal from './SupplierCreateModal';

const LIMIT = 20;
const errorText = (err, fallback) => {
    const message = err?.response?.data?.message;
    return Array.isArray(message) ? message.join('. ') : message || fallback;
};

/** Nhà cung cấp của Kidoedu và của từng cửa hàng (BE trả ownerName; created_by NULL = Kidoedu). */
export default function SupplierManagement() {
    const [rows, setRows] = useState([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [keyword, setKeyword] = useState('');
    const [search, setSearch] = useState('');
    const [owner, setOwner] = useState('');
    const [owners, setOwners] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [deleteState, setDeleteState] = useState({ pending: false, error: '' });
    const canWrite = hasPermission(['supplier.update']) || hasPermission(['inventory.create']);
    const canDelete = hasPermission(['supplier.delete']);

    const load = useCallback(async (signal) => {
        setLoading(true);
        setError('');
        try {
            const params = { page, limit: LIMIT, ...(search && { keyword: search }), ...(owner && { createdBy: owner }) };
            const { data } = await inventoryApi.listSuppliers(params, signal);
            setRows(data.data ?? []);
            setTotal(data.total ?? 0);
        } catch (err) {
            if (err?.name !== 'CanceledError') setError(errorText(err, 'Không tải được nhà cung cấp.'));
        } finally {
            if (!signal?.aborted) setLoading(false);
        }
    }, [page, search, owner]);

    useEffect(() => {
        const controller = new AbortController();
        load(controller.signal);
        return () => controller.abort();
    }, [load]);

    // Danh sách cửa hàng cho bộ lọc: lấy từ các nhà cung cấp đang có.
    useEffect(() => {
        const controller = new AbortController();
        inventoryApi.listSuppliers({ limit: 200 }, controller.signal).then(({ data }) => {
            const map = new Map();
            for (const s of data.data ?? []) if (s.createdBy != null) map.set(s.createdBy, s.ownerName || `#${s.createdBy}`);
            setOwners([...map.entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1]))));
        }).catch(() => {});
        return () => controller.abort();
    }, [notice]);

    const columns = useMemo(() => [
        { key: 'supplierName', label: 'Nhà cung cấp', render: (s) => <>
            <div className="fw-semibold">{s.supplierName}</div>
            {s.note && <div className="small text-muted">{s.note}</div>}
        </> },
        { key: 'contact', label: 'Liên hệ', render: (s) => (s.phone || s.email) ? <>
            {s.phone && <div>{s.phone}</div>}
            {s.email && <div className="small text-muted">{s.email}</div>}
        </> : '—' },
        { key: 'address', label: 'Địa chỉ', render: (s) => s.address || '—' },
        { key: 'owner', label: 'Thuộc', render: (s) => s.createdBy == null
            ? <StatusBadge tone="info">Kidoedu</StatusBadge>
            : <StatusBadge>{s.ownerName || `Cửa hàng #${s.createdBy}`}</StatusBadge> },
        { key: 'createdAt', label: 'Ngày tạo', render: (s) => s.createdAt ? new Date(s.createdAt).toLocaleDateString('vi-VN') : '—' },
        { key: 'actions', label: '', render: (s) => <div className="d-flex gap-2 justify-content-end">
            {canWrite && <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setEditing(s)}>Sửa</button>}
            {canDelete && <button type="button" className="btn btn-sm btn-outline-danger"
                onClick={() => { setDeleteState({ pending: false, error: '' }); setDeleting(s); }}>Xoá</button>}
        </div> },
    ], [canWrite, canDelete]);

    const confirmDelete = async () => {
        setDeleteState({ pending: true, error: '' });
        try {
            await inventoryApi.deleteSupplier(deleting.supplierId);
            setNotice(`Đã xoá "${deleting.supplierName}".`);
            setDeleting(null);
            if (rows.length === 1 && page > 1) setPage(page - 1); else load();
        } catch (err) {
            setDeleteState({ pending: false, error: errorText(err, 'Xoá thất bại.') });
        }
    };

    const pages = Math.max(1, Math.ceil(total / LIMIT));

    return <section className="admin-page">
        <PageHeader title="Nhà cung cấp" actions={canWrite &&
            <button type="button" className="btn btn-primary" onClick={() => setEditing({})}>
                <i className="bi bi-plus-lg me-1" aria-hidden="true" />Thêm nhà cung cấp
            </button>} />

        <div className="card">
        <form className="card-body admin-filters align-items-end"
            onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(keyword.trim()); }}>
            <FormField label="Tìm kiếm">
                <input className="form-control" placeholder="Tên, số điện thoại, email…" value={keyword}
                    onChange={(event) => setKeyword(event.target.value)} />
            </FormField>
            <FormField label="Thuộc">
                <select className="form-select" value={owner} onChange={(event) => { setPage(1); setOwner(event.target.value); }}>
                    <option value="">Tất cả</option>
                    <option value="none">Kidoedu</option>
                    {owners.map(([id, name]) => <option key={id} value={id}>Cửa hàng: {name}</option>)}
                </select>
            </FormField>
            <div><button type="submit" className="btn btn-outline-primary">Tìm</button></div>
        </form>
        {notice && <div className="alert alert-success mx-3" role="status">{notice}</div>}
            {loading || error
                ? <div className="card-body pt-0"><RequestState loading={loading} error={error} retry={() => load()} /></div>
                : <DataTable columns={columns} rows={rows} rowKey={(s) => s.supplierId}
                    empty={search || owner ? 'Không có nhà cung cấp khớp bộ lọc.' : 'Chưa có nhà cung cấp.'} />}
        </div>

        <div className="d-flex justify-content-between align-items-center mt-3">
            <span className="text-muted small">{total} nhà cung cấp</span>
            {pages > 1 && <div className="d-flex align-items-center gap-2">
                <button type="button" className="btn btn-sm btn-outline-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Trước</button>
                <span className="small">Trang {page}/{pages}</span>
                <button type="button" className="btn btn-sm btn-outline-secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Sau →</button>
            </div>}
        </div>

        {editing && <SupplierCreateModal show supplier={editing.supplierId ? editing : null}
            onClose={() => setEditing(null)}
            onSaved={(saved) => {
                setNotice(editing.supplierId ? `Đã cập nhật "${saved?.supplierName ?? ''}".` : `Đã thêm "${saved?.supplierName ?? ''}".`);
                load();
            }} />}

        {deleting && <ConfirmDialog title="Xoá nhà cung cấp" confirmLabel="Xoá" pending={deleteState.pending}
            error={deleteState.error} onClose={() => setDeleting(null)} onConfirm={confirmDelete}>
            Xoá <strong>{deleting.supplierName}</strong>
            {deleting.createdBy != null && <> (của cửa hàng {deleting.ownerName || `#${deleting.createdBy}`})</>}?
            Nhà cung cấp đã có phiếu nhập sẽ không xoá được.
        </ConfirmDialog>}
    </section>;
}

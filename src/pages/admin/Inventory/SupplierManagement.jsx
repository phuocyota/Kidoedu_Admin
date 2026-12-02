import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw, Truck } from 'lucide-react';
import { inventoryApi } from '../../../services/inventory';
import { hasPermission } from '../../../utils/permission';
import { ConfirmDialog, DataTable, FormField, PageHeader, Pagination, RequestState, SearchField, StatCard, StatusBadge, Toolbar } from '../../../components/admin/AdminUI';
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
        <PageHeader title="Nhà cung cấp" eyebrow="Vận hành / Nhà cung cấp"
            description="Quản lý thông tin liên hệ của nhà cung cấp KidoEdu và cửa hàng."
            actions={<button type="button" className="btn btn-outline-secondary" onClick={() => load()} disabled={loading}>
                <RefreshCw size={16} /> Làm mới
            </button>} />
        {!loading && !error && <div className="admin-stat-grid mb-3">
            <StatCard icon={Truck} tone="indigo" label={search || owner ? 'Nhà cung cấp khớp bộ lọc' : 'Tổng số nhà cung cấp'}
                value={total.toLocaleString('vi-VN')} />
        </div>}
        <div className="card">
            <form onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(keyword.trim()); }}>
                <Toolbar more={<FormField label="Thuộc">
                    <select className="form-select" value={owner} onChange={(event) => { setPage(1); setOwner(event.target.value); }}>
                        <option value="">Tất cả</option>
                        <option value="none">Kidoedu</option>
                        {owners.map(([id, name]) => <option key={id} value={id}>Cửa hàng: {name}</option>)}
                    </select>
                </FormField>}>
                    <SearchField label="Tìm nhà cung cấp" placeholder="Tên, số điện thoại, email…" value={keyword}
                        onChange={(event) => setKeyword(event.target.value)} />
                    <button type="submit" className="btn btn-outline-secondary">Tìm</button>
                    {canWrite && <button type="button" className="btn btn-accent" onClick={() => setEditing({})}>
                        <Plus size={16} /> Thêm nhà cung cấp
                    </button>}
                </Toolbar>
            </form>
            {notice && <div className="alert alert-success m-3" role="status">{notice}</div>}
            <RequestState loading={loading} error={error} retry={() => load()} />
            {!loading && !error && <>
                <DataTable columns={columns} rows={rows} rowKey={(supplier) => supplier.supplierId}
                    empty={search || owner ? 'Không có nhà cung cấp khớp bộ lọc.' : 'Chưa có nhà cung cấp.'} />
                <Pagination label="Phân trang nhà cung cấp" page={page} pageCount={pages} total={total}
                    hasNext={page < pages} onPrevious={() => setPage(page - 1)} onNext={() => setPage(page + 1)} />
            </>}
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

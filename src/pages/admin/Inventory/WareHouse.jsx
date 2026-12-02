import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, RefreshCw, Warehouse } from 'lucide-react';
import { EmptyState, PageHeader, RequestState, StatCard } from '../../../components/admin/AdminUI';
import { Link } from 'react-router-dom';
import { createWarehouse, deleteWarehouse, getWarehouses, updateWarehouse } from '../../../services/warehouse';
import './css/InventoryManager.css';

const emptyForm = { warehouseName: '', warehouseCode: '', address: '' };
const labels = { warehouseName: 'Tên kho', warehouseCode: 'Mã kho', address: 'Địa chỉ' };
const errorMessage = (error, fallback) => error.response?.status === 409 ? 'Mã kho đã được sử dụng.' : fallback;

export default function WarehouseList() {
    const [warehouses, setWarehouses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [listError, setListError] = useState('');
    const [notice, setNotice] = useState('');
    const [action, setAction] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [formError, setFormError] = useState('');
    const [pending, setPending] = useState(false);
    const dialog = useRef(null);
    const editing = action?.type === 'edit';
    const deleting = action?.type === 'delete';
    const title = deleting ? 'Xóa kho' : editing ? 'Chỉnh sửa kho' : 'Tạo kho';

    const load = useCallback(async (signal) => {
        setLoading(true);
        setListError('');
        try {
            const rows = await getWarehouses(signal);
            if (!signal?.aborted) setWarehouses(rows);
        } catch {
            if (!signal?.aborted) setListError('Không tải được danh sách kho.');
        } finally {
            if (!signal?.aborted) setLoading(false);
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        load(controller.signal);
        return () => controller.abort();
    }, [load]);

    useEffect(() => {
        if (action && !dialog.current.open) dialog.current.showModal();
    }, [action]);

    const open = (type, warehouse) => {
        setForm(warehouse ? {
            warehouseName: warehouse.warehouseName, warehouseCode: warehouse.warehouseCode, address: warehouse.address || '',
        } : emptyForm);
        setFormError('');
        setNotice('');
        setAction({ type, warehouse });
    };

    const save = async (event) => {
        event.preventDefault();
        if (pending) return;
        const data = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]));
        if (!deleting && (!data.warehouseName || !data.warehouseCode)) return setFormError('Hãy nhập tên và mã kho.');
        setPending(true);
        setFormError('');
        try {
            if (deleting) await deleteWarehouse(action.warehouse.warehouseId);
            else if (editing) await updateWarehouse(action.warehouse.warehouseId, data);
            else await createWarehouse(data);
            dialog.current.close();
            setNotice(deleting ? 'Đã xóa kho.' : editing ? 'Đã cập nhật kho.' : 'Đã tạo kho.');
            await load();
        } catch (error) {
            setFormError(errorMessage(error, deleting ? 'Không thể xóa kho. Hãy kiểm tra phiếu kho và tồn kho liên quan.' : 'Không thể lưu kho. Vui lòng thử lại.'));
        } finally {
            setPending(false);
        }
    };

    return (
        <section className="admin-page">
            <PageHeader title="Tổng quan kho" description="Quản lý danh sách kho và mở tồn kho theo từng địa điểm."
                actions={<>
                    <button type="button" className="btn btn-outline-secondary" onClick={() => load()} disabled={loading}><RefreshCw size={16} /> Làm mới</button>
                    <button type="button" className="btn btn-accent" onClick={() => open('create')}><Plus size={16} /> Tạo kho</button>
                </>} />
            {notice && <div className="alert alert-success" role="status">{notice}</div>}
            {(loading || listError) && <div className="card"><RequestState loading={loading} error={listError} retry={() => load()} /></div>}
            {!loading && !listError && <div className="admin-stat-grid mb-3">
                <StatCard icon={Warehouse} tone="blue" label="Tổng số kho" value={warehouses.length.toLocaleString('vi-VN')} />
            </div>}
            {!loading && !listError && warehouses.length === 0 && <div className="card"><EmptyState>Chưa có kho.</EmptyState></div>}
            {!loading && !listError && <div className="row g-3">
                {warehouses.map((warehouse) => (
                    <div key={warehouse.warehouseId} className="col-12 col-md-6 col-xl-3">
                        <article className="card h-100 shadow-sm">
                            <div className="card-body">
                                <span className="badge text-bg-light mb-2">{warehouse.warehouseCode}</span>
                                <h2 className="h5"><Link to={`/inventory?warehouseId=${warehouse.warehouseId}`}>{warehouse.warehouseName}</Link></h2>
                                <p className="text-muted mb-0">{warehouse.address || 'Chưa có địa chỉ'}</p>
                            </div>
                            <div className="card-footer d-flex gap-2 bg-white">
                                <button className="btn btn-sm btn-outline-secondary" aria-label={`Sửa ${warehouse.warehouseName}`} onClick={() => open('edit', warehouse)}>Sửa</button>
                                <button className="btn btn-sm btn-outline-danger" aria-label={`Xóa ${warehouse.warehouseName}`} onClick={() => open('delete', warehouse)}>Xóa</button>
                            </div>
                        </article>
                    </div>
                ))}
            </div>}
            <dialog className="kido-admin-dialog" ref={dialog} aria-labelledby="warehouse-dialog-title"
                onCancel={(event) => { if (pending) event.preventDefault(); }}
                onClose={() => setAction(null)}>
                {action && <form onSubmit={save}>
                    <h2 className="h5 mb-3" id="warehouse-dialog-title">{title}</h2>
                    {deleting ? <p>Bạn có muốn xóa kho <strong>{action.warehouse.warehouseName}</strong>?</p> : (
                        <fieldset disabled={pending}>
                            {Object.entries(labels).map(([key, label]) => (
                                <label className="form-label d-block mb-3" key={key}>{label}
                                    <input className="form-control mt-1" value={form[key]} required={key !== 'address'}
                                        onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} />
                                </label>
                            ))}
                        </fieldset>
                    )}
                    {formError && <p className="alert alert-danger" role="alert">{formError}</p>}
                    <div className="d-flex justify-content-end gap-2">
                        <button type="button" className="btn btn-outline-secondary" disabled={pending} onClick={() => dialog.current.close()}>Hủy</button>
                        <button type="submit" className={`btn btn-${deleting ? 'danger' : 'primary'}`} disabled={pending}>
                            {pending ? 'Đang xử lý…' : deleting ? 'Xóa kho' : 'Lưu kho'}
                        </button>
                    </div>
                </form>}
            </dialog>
        </section>
    );
}

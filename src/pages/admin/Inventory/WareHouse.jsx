import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, RefreshCw, Warehouse } from 'lucide-react';
import { EmptyState, PageHeader, RequestState, StatCard } from '../../../components/admin/AdminUI';
import { Link } from 'react-router-dom';
import { createWarehouse, deleteWarehouse, getWarehouseOverview, getWarehouses, updateWarehouse } from '../../../services/warehouse';
import WarehouseOverviewDashboard from './WarehouseOverviewDashboard';
import './css/InventoryManager.css';
import './css/WarehouseOverview.css';

const emptyForm = { warehouseName: '', warehouseCode: '', address: '' };
const labels = { warehouseName: 'Tên kho', warehouseCode: 'Mã kho', address: 'Địa chỉ' };
const businessDay = (offset = 0) => {
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
    const day = new Date(`${today}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + offset);
    return day.toISOString().slice(0, 10);
};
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
    const [days, setDays] = useState(30);
    const [scope, setScope] = useState('');
    const [overview, setOverview] = useState(null);
    const [overviewLoading, setOverviewLoading] = useState(true);
    const [overviewError, setOverviewError] = useState('');
    const [overviewVersion, setOverviewVersion] = useState(0);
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
        const controller = new AbortController();
        setOverviewLoading(true);
        setOverviewError('');
        getWarehouseOverview({ from: businessDay(1 - days), to: businessDay(), warehouseId: scope || undefined }, controller.signal)
            .then((data) => setOverview(data))
            .catch((error) => {
                if (!controller.signal.aborted) setOverviewError(error.response?.data?.message || 'Không tải được số liệu tổng quan kho.');
            })
            .finally(() => { if (!controller.signal.aborted) setOverviewLoading(false); });
        return () => controller.abort();
    }, [days, scope, overviewVersion]);

    const refreshAll = () => {
        load();
        setOverviewVersion((value) => value + 1);
    };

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
            setOverviewVersion((value) => value + 1);
        } catch (error) {
            setFormError(errorMessage(error, deleting ? 'Không thể xóa kho. Hãy kiểm tra phiếu kho và tồn kho liên quan.' : 'Không thể lưu kho. Vui lòng thử lại.'));
        } finally {
            setPending(false);
        }
    };

    return (
        <section className="admin-page">
            <PageHeader title="Tổng quan kho" description="Số dư hiện tại, biến động nhập xuất và cảnh báo của kho."
                actions={<>
                    <select className="form-select w-auto" aria-label="Phạm vi kho" value={scope} onChange={(event) => setScope(event.target.value)}>
                        <option value="">Tất cả kho</option>
                        {warehouses.map((warehouse) => <option key={warehouse.warehouseId} value={warehouse.warehouseId}>{warehouse.warehouseName}</option>)}
                    </select>
                    <select className="form-select w-auto" aria-label="Khoảng thời gian biểu đồ" value={days} onChange={(event) => setDays(Number(event.target.value))}>
                        <option value={7}>7 ngày</option>
                        <option value={30}>30 ngày</option>
                        <option value={90}>90 ngày</option>
                    </select>
                    <button type="button" className="btn btn-outline-secondary" onClick={refreshAll} disabled={loading || overviewLoading}><RefreshCw size={16} /> Làm mới</button>
                    <button type="button" className="btn btn-accent" onClick={() => open('create')}><Plus size={16} /> Tạo kho</button>
                </>} />
            {notice && <div className="alert alert-success" role="status">{notice}</div>}
            {overview
                ? <div aria-busy={overviewLoading} className={overviewLoading ? 'warehouse-refreshing' : undefined}>
                    <WarehouseOverviewDashboard data={overview} />
                </div>
                : <div className="card mb-3"><RequestState loading={overviewLoading} error={overviewError}
                    retry={() => setOverviewVersion((value) => value + 1)} /></div>}
            {overview && overviewError && <div className="alert alert-warning mt-2" role="alert">{overviewError}</div>}
            <h2 className="h5 mt-4 mb-3">Danh sách kho</h2>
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

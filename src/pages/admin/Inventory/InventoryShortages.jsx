import { useCallback, useEffect, useState } from 'react';
import { ArrowDownToLine, PackagePlus, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { inventoryApi } from '../../../services/inventory';
import { hasPermission } from '../../../utils/permission';
import { inventoryPermissions } from '../../../constants/inventoryNavigation';
import { DataTable, PageHeader, RequestState, StatCard } from '../../../components/admin/AdminUI';

const number = (value) => Number(value).toLocaleString('vi-VN');

const columns = [
    { key: 'productName', label: 'Sản phẩm', render: (row) => <>
        <div className="fw-semibold">{row.productName}</div>
        {row.variantName && row.variantName !== row.productName && <div className="small text-muted">{row.variantName}</div>}
    </> },
    { key: 'missing', label: 'Cần nhập', className: 'text-end', render: (row) => <strong className="text-danger">{number(row.missing)}</strong> },
    { key: 'needed', label: 'Khách đặt', className: 'text-end', render: (row) => number(row.needed) },
    { key: 'onHand', label: 'Đang có', className: 'text-end', render: (row) => number(row.onHand) },
    { key: 'orderIds', label: 'Đơn hàng', render: (row) => row.orderIds.map((id) => `#${id}`).join(', ') },
    { key: 'oldestOrderAt', label: 'Đơn sớm nhất', render: (row) => new Date(row.oldestOrderAt).toLocaleDateString('vi-VN') },
];

/** Hàng còn thiếu của các đơn đang mở, gộp theo mặt hàng để kho nhập một lần. */
export default function InventoryShortages() {
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async (signal) => {
        setLoading(true);
        setError('');
        try {
            const { data } = await inventoryApi.shortages(signal);
            setRows(data);
        } catch {
            if (!signal?.aborted) setError('Không tải được danh sách hàng cần nhập.');
        } finally {
            if (!signal?.aborted) setLoading(false);
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        load(controller.signal);
        return () => controller.abort();
    }, [load]);

    return <section className="admin-page">
        <PageHeader title="Hàng cần nhập" eyebrow="Vận hành / Kho"
            description="Hàng còn thiếu của các đơn chưa giao, gộp theo từng mặt hàng. Không tính đơn online chưa thanh toán."
            actions={<>
                <button type="button" className="btn btn-outline-secondary" onClick={() => load()} disabled={loading}>
                    <RefreshCw size={16} /> Làm mới
                </button>
                {hasPermission(inventoryPermissions.create) && <Link className="btn btn-accent" to="/inventory/receipts/new">
                    <ArrowDownToLine size={16} /> Tạo phiếu nhập
                </Link>}
            </>} />
        {!loading && !error && <div className="admin-stat-grid mb-3">
            <StatCard icon={PackagePlus} tone="highlight" label="Mặt hàng cần nhập" value={number(rows.length)} />
        </div>}
        <div className="card">
            <RequestState loading={loading} error={error} retry={() => load()} />
            {!loading && !error && <DataTable columns={columns} rows={rows} rowKey={(row) => row.variantId}
                empty="Đủ hàng cho mọi đơn đang mở." />}
        </div>
    </section>;
}

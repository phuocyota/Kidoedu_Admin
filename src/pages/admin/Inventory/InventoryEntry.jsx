import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader, RequestState } from '../../../components/admin/AdminUI';
import { inventoryApi } from '../../../services/inventory';
import InventoryModal from './InventoryModal';
import { inventoryListPath } from '../../../constants/inventoryNavigation';
import { documentForms } from './inventoryFormData';
import { useInventoryQuery } from './inventoryHooks';

export default function InventoryEntry({ kind }) {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const warehouseId = Number(params.get('warehouseId')) || undefined;
    const warehouses = useInventoryQuery(inventoryApi.getWarehouses, 'warehouses');
    const [saved, setSaved] = useState(null);
    const listPath = inventoryListPath(kind);
    const hasList = listPath !== '/inventory';
    const backToList = (state) => navigate({ pathname: listPath, search: warehouseId ? `?warehouseId=${warehouseId}` : '' }, { state });
    return <section className="admin-page">
        {(!warehouses.data || saved) && <PageHeader title={documentForms[kind].title} eyebrow={`Kho / ${documentForms[kind].label}`} />}
        <RequestState {...warehouses} />
        {saved && <div className="alert alert-success d-flex align-items-center flex-wrap gap-3" role="status">
            <span>Đã lưu phiếu. <strong>{saved.receiptCode || saved.issueCode || saved.transferCode || saved.documentNo}</strong></span>
            {saved.documentNo && saved.id && <Link to={`/inventory/documents/${saved.id}`}>Xem chi tiết</Link>}
            <button className="btn btn-outline-primary btn-sm ms-auto" type="button" onClick={() => setSaved(null)}>Tạo phiếu mới</button>
        </div>}
        {warehouses.data && !saved && <InventoryModal key={warehouseId} kind={kind} warehouses={warehouses.data}
            warehouseId={warehouseId} inline onClose={() => backToList()} onSaved={(result) => {
                const code = result?.receiptCode || result?.issueCode || result?.documentNo;
                if (hasList) backToList({ notice: `Đã lưu ${kind === 'issue' ? 'phiếu xuất kho' : 'phiếu nhập kho'}${code ? ` ${code}` : ''}.` });
                else setSaved(result ?? {});
            }} />}
    </section>;
}

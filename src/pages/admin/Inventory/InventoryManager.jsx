import { useState } from 'react';
import { PageHeader } from '../../../components/admin/AdminUI';
import InventoryReceipts from './InventoryReceipts';
import InventoryProduct from './InventoryProduct';
import './css/InventoryManager.css';

export default function InventoryManager() {
    const [tab, setTab] = useState('stock');
    return <section className="admin-page">
        <PageHeader title="Tồn kho" />
        <div className="nav nav-pills gap-2 mb-3" aria-label="Nội dung tồn kho">
            {[['stock', 'Sản phẩm trong kho'], ['legacy', 'Phiếu nhập / xuất']].map(([id, label]) =>
                <button key={id} type="button" className={`nav-link ${tab === id ? 'active' : ''}`} aria-pressed={tab === id}
                    onClick={() => setTab(id)}>{label}</button>
            )}
        </div>
        {tab === 'stock' ? <InventoryProduct /> : <InventoryReceipts />}
    </section>;
}

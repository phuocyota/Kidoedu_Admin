import React, { useState } from 'react';
import { createPromotion, updatePromotion, deletePromotion } from '../../../services/promotion';
import PromotionsTable from '../../../components/admin/CouponManagement/PromotionsTable';
import PromotionForm from '../../../components/admin/CouponManagement/PromotionForm';

export default function PromotionTab({ data, reload }) {
    const [editing, setEditing] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    return (
        <>
            <button className="btn btn-success mb-2" onClick={() => { setError(''); setEditing({}); }}>
                + Tạo khuyến mãi
            </button>

            <PromotionsTable
                data={data}
                onEdit={(promotion) => { setError(''); setEditing(promotion); }}
                onDelete={async (id) => {
                    setError('');
                    try { await deletePromotion(id); await reload(); }
                    catch { setError('Không xóa được khuyến mãi.'); }
                }}
            />

            <PromotionForm
                open={editing !== null}
                initial={editing}
                pending={saving}
                error={error}
                onClose={() => setEditing(null)}
                onSubmit={async (form) => {
                    if (saving) return;
                    setSaving(true);
                    setError('');
                    try {
                        await (editing?.id ? updatePromotion(editing.id, form) : createPromotion(form));
                        setEditing(null);
                        await reload();
                    } catch (requestError) {
                        setError(requestError.response?.data?.message || 'Không lưu được khuyến mãi. Vui lòng thử lại.');
                    } finally {
                        setSaving(false);
                    }
                }}
            />
            {!editing && error && <p className="alert alert-danger" role="alert">{error}</p>}
        </>
    );
}
